-- =====================================================================
-- TecOS SaaS — estrutura multiempresa (100% ADITIVA)
--
-- NÃO altera nenhuma tabela, coluna, função, política ou gatilho existente.
-- Só cria objetos novos, todos com o prefixo "tecos_":
--   * public.tecos_*            tabelas novas
--   * tecos_private.*           funções auxiliares (fora da API pública)
--   * public.tecos_create_organization / tecos_next_ticket_code  (RPC)
--
-- O fluxo atual da Link Innova (linkinnova_tickets etc.) continua intacto.
-- Aplicar como migração única: se qualquer comando falhar, nada é gravado.
-- =====================================================================

create schema if not exists tecos_private;
revoke all on schema tecos_private from public, anon;
grant usage on schema tecos_private to authenticated;

-- ---------------------------------------------------------------------
-- Funções de apoio (sem dependência de tabelas)
-- ---------------------------------------------------------------------
create or replace function tecos_private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------
create table if not exists public.tecos_plans (
  id text primary key,
  name text not null,
  description text not null default '',
  monthly_price numeric(10,2) not null default 0 check (monthly_price >= 0),
  annual_price numeric(10,2) check (annual_price is null or annual_price >= 0),
  max_technicians integer check (max_technicians is null or max_technicians > 0), -- null = ilimitado
  max_tickets_month integer check (max_tickets_month is null or max_tickets_month > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.tecos_organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  document text not null default '',
  email text not null default '',
  phone text not null default '',
  logo_url text,
  ticket_seq integer not null default 1000,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tecos_org_members (
  organization_id uuid not null references public.tecos_organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','admin','tecnico')),
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index if not exists tecos_org_members_user_idx on public.tecos_org_members(user_id);

create table if not exists public.tecos_subscriptions (
  organization_id uuid primary key references public.tecos_organizations(id) on delete cascade,
  plan_id text not null references public.tecos_plans(id),
  status text not null default 'trial' check (status in ('trial','active','past_due','suspended','canceled')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly','annual')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  custom_price numeric(10,2) check (custom_price is null or custom_price >= 0),
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.tecos_org_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.tecos_organizations(id) on delete cascade,
  ticket_code text not null,
  payload jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  assigned_technician_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, ticket_code)
);
create index if not exists tecos_org_tickets_org_idx on public.tecos_org_tickets(organization_id, updated_at desc);
create index if not exists tecos_org_tickets_tech_idx on public.tecos_org_tickets(assigned_technician_id);

create table if not exists public.tecos_org_clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.tecos_organizations(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tecos_org_clients_org_idx on public.tecos_org_clients(organization_id);

create table if not exists public.tecos_org_materials (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.tecos_organizations(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tecos_org_materials_org_idx on public.tecos_org_materials(organization_id);

-- Preços e regras de cobrança (legível por toda a equipe da empresa).
create table if not exists public.tecos_org_settings (
  organization_id uuid primary key references public.tecos_organizations(id) on delete cascade,
  pricing jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Dados bancários / Pix da empresa (somente dono e administradores).
create table if not exists public.tecos_org_payment_settings (
  organization_id uuid primary key references public.tecos_organizations(id) on delete cascade,
  pix_key text not null default '',
  pix_key_type text not null default 'aleatoria' check (pix_key_type in ('cpf','cnpj','email','telefone','aleatoria')),
  beneficiary_name text not null default '',
  beneficiary_city text not null default '',
  bank_name text not null default '',
  bank_branch text not null default '',
  bank_account text not null default '',
  bank_account_type text not null default 'corrente' check (bank_account_type in ('corrente','poupanca','pagamento')),
  document_number text not null default '',
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Funções que dependem das tabelas
-- ---------------------------------------------------------------------
create or replace function tecos_private.is_member(_org uuid, _roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tecos_org_members m
    where m.organization_id = _org
      and m.user_id = (select auth.uid())
      and not m.blocked
      and (_roles is null or m.role = any (_roles))
  );
$$;

-- Licença permite gravar? (teste válido, ativa ou em atraso — suspensa/cancelada só lê)
create or replace function tecos_private.org_writable(_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tecos_subscriptions s
    where s.organization_id = _org
      and (
        (s.status = 'trial' and (s.trial_ends_at is null or s.trial_ends_at > now()))
        or s.status in ('active','past_due')
      )
  );
$$;

-- Administrador da plataforma = Administrador Master já existente (apenas leitura da lista).
create or replace function tecos_private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.master_admins a where a.user_id = (select auth.uid())
  );
$$;

create or replace function tecos_private.lock_organization_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'A empresa de um registro não pode ser alterada.';
  end if;
  return new;
end;
$$;

create or replace function tecos_private.lock_ticket_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'A empresa de um registro não pode ser alterada.';
  end if;
  if new.ticket_code is distinct from old.ticket_code then
    raise exception 'O código do chamado não pode ser alterado.';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Gatilhos (apenas nas tabelas novas)
-- ---------------------------------------------------------------------
drop trigger if exists tecos_touch on public.tecos_organizations;
create trigger tecos_touch before update on public.tecos_organizations
  for each row execute function tecos_private.touch_updated_at();
drop trigger if exists tecos_touch on public.tecos_subscriptions;
create trigger tecos_touch before update on public.tecos_subscriptions
  for each row execute function tecos_private.touch_updated_at();
drop trigger if exists tecos_touch on public.tecos_org_tickets;
create trigger tecos_touch before update on public.tecos_org_tickets
  for each row execute function tecos_private.touch_updated_at();
drop trigger if exists tecos_touch on public.tecos_org_clients;
create trigger tecos_touch before update on public.tecos_org_clients
  for each row execute function tecos_private.touch_updated_at();
drop trigger if exists tecos_touch on public.tecos_org_materials;
create trigger tecos_touch before update on public.tecos_org_materials
  for each row execute function tecos_private.touch_updated_at();
drop trigger if exists tecos_touch on public.tecos_org_settings;
create trigger tecos_touch before update on public.tecos_org_settings
  for each row execute function tecos_private.touch_updated_at();
drop trigger if exists tecos_touch on public.tecos_org_payment_settings;
create trigger tecos_touch before update on public.tecos_org_payment_settings
  for each row execute function tecos_private.touch_updated_at();

drop trigger if exists tecos_lock_org on public.tecos_org_tickets;
create trigger tecos_lock_org before update on public.tecos_org_tickets
  for each row execute function tecos_private.lock_ticket_code();
drop trigger if exists tecos_lock_org on public.tecos_org_clients;
create trigger tecos_lock_org before update on public.tecos_org_clients
  for each row execute function tecos_private.lock_organization_id();
drop trigger if exists tecos_lock_org on public.tecos_org_materials;
create trigger tecos_lock_org before update on public.tecos_org_materials
  for each row execute function tecos_private.lock_organization_id();

-- ---------------------------------------------------------------------
-- Segurança em nível de linha (RLS)
-- ---------------------------------------------------------------------
alter table public.tecos_plans enable row level security;
alter table public.tecos_organizations enable row level security;
alter table public.tecos_org_members enable row level security;
alter table public.tecos_subscriptions enable row level security;
alter table public.tecos_org_tickets enable row level security;
alter table public.tecos_org_clients enable row level security;
alter table public.tecos_org_materials enable row level security;
alter table public.tecos_org_settings enable row level security;
alter table public.tecos_org_payment_settings enable row level security;

-- Visitantes sem login não acessam nada, exceto a lista pública de planos (página de vendas).
revoke all on public.tecos_organizations, public.tecos_org_members, public.tecos_subscriptions,
  public.tecos_org_tickets, public.tecos_org_clients, public.tecos_org_materials,
  public.tecos_org_settings, public.tecos_org_payment_settings from anon;
revoke all on public.tecos_plans from anon;
grant select on public.tecos_plans to anon;

-- A empresa só é criada pela função tecos_create_organization; o contador de OS
-- e demais campos internos não podem ser alterados diretamente pelo cliente.
revoke insert, delete on public.tecos_organizations from authenticated;
revoke update on public.tecos_organizations from authenticated;
grant update (name, document, email, phone, logo_url) on public.tecos_organizations to authenticated;

-- Planos
drop policy if exists "tecos plans read active" on public.tecos_plans;
create policy "tecos plans read active" on public.tecos_plans
  for select to anon, authenticated using (active is true);
drop policy if exists "tecos plans platform admin all" on public.tecos_plans;
create policy "tecos plans platform admin all" on public.tecos_plans
  for all to authenticated
  using (tecos_private.is_platform_admin()) with check (tecos_private.is_platform_admin());

-- Empresas
drop policy if exists "tecos orgs select" on public.tecos_organizations;
create policy "tecos orgs select" on public.tecos_organizations
  for select to authenticated
  using (tecos_private.is_member(id) or tecos_private.is_platform_admin());
drop policy if exists "tecos orgs update" on public.tecos_organizations;
create policy "tecos orgs update" on public.tecos_organizations
  for update to authenticated
  using (tecos_private.is_member(id, array['owner','admin']))
  with check (tecos_private.is_member(id, array['owner','admin']));

-- Membros (técnicos entram por função de servidor; admins só gerenciam técnicos)
drop policy if exists "tecos members select" on public.tecos_org_members;
create policy "tecos members select" on public.tecos_org_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or tecos_private.is_member(organization_id)
    or tecos_private.is_platform_admin()
  );
drop policy if exists "tecos members update technicians" on public.tecos_org_members;
create policy "tecos members update technicians" on public.tecos_org_members
  for update to authenticated
  using (role = 'tecnico' and tecos_private.is_member(organization_id, array['owner','admin']))
  with check (role = 'tecnico' and tecos_private.is_member(organization_id, array['owner','admin']));
drop policy if exists "tecos members delete technicians" on public.tecos_org_members;
create policy "tecos members delete technicians" on public.tecos_org_members
  for delete to authenticated
  using (role = 'tecnico' and tecos_private.is_member(organization_id, array['owner','admin']));

-- Assinaturas (clientes só leem; quem altera é o administrador da plataforma / servidor)
drop policy if exists "tecos subscriptions select" on public.tecos_subscriptions;
create policy "tecos subscriptions select" on public.tecos_subscriptions
  for select to authenticated
  using (tecos_private.is_member(organization_id) or tecos_private.is_platform_admin());
drop policy if exists "tecos subscriptions platform admin write" on public.tecos_subscriptions;
create policy "tecos subscriptions platform admin write" on public.tecos_subscriptions
  for all to authenticated
  using (tecos_private.is_platform_admin()) with check (tecos_private.is_platform_admin());

-- Chamados: admin/dono veem todos da empresa; técnico vê só os atribuídos a ele.
drop policy if exists "tecos tickets select" on public.tecos_org_tickets;
create policy "tecos tickets select" on public.tecos_org_tickets
  for select to authenticated
  using (
    tecos_private.is_member(organization_id, array['owner','admin'])
    or (assigned_technician_id = (select auth.uid()) and tecos_private.is_member(organization_id, array['tecnico']))
  );
drop policy if exists "tecos tickets insert" on public.tecos_org_tickets;
create policy "tecos tickets insert" on public.tecos_org_tickets
  for insert to authenticated
  with check (
    tecos_private.is_member(organization_id, array['owner','admin'])
    and tecos_private.org_writable(organization_id)
  );
drop policy if exists "tecos tickets update admin" on public.tecos_org_tickets;
create policy "tecos tickets update admin" on public.tecos_org_tickets
  for update to authenticated
  using (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id))
  with check (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id));
drop policy if exists "tecos tickets update technician" on public.tecos_org_tickets;
create policy "tecos tickets update technician" on public.tecos_org_tickets
  for update to authenticated
  using (
    assigned_technician_id = (select auth.uid())
    and tecos_private.is_member(organization_id, array['tecnico'])
    and tecos_private.org_writable(organization_id)
  )
  with check (
    assigned_technician_id = (select auth.uid())
    and tecos_private.is_member(organization_id, array['tecnico'])
  );
drop policy if exists "tecos tickets delete" on public.tecos_org_tickets;
create policy "tecos tickets delete" on public.tecos_org_tickets
  for delete to authenticated
  using (tecos_private.is_member(organization_id, array['owner','admin']));

-- Clientes e materiais: equipe lê; dono/admin grava (com licença válida).
drop policy if exists "tecos clients select" on public.tecos_org_clients;
create policy "tecos clients select" on public.tecos_org_clients
  for select to authenticated using (tecos_private.is_member(organization_id));
drop policy if exists "tecos clients write" on public.tecos_org_clients;
create policy "tecos clients write" on public.tecos_org_clients
  for all to authenticated
  using (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id))
  with check (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id));

drop policy if exists "tecos materials select" on public.tecos_org_materials;
create policy "tecos materials select" on public.tecos_org_materials
  for select to authenticated using (tecos_private.is_member(organization_id));
drop policy if exists "tecos materials write" on public.tecos_org_materials;
create policy "tecos materials write" on public.tecos_org_materials
  for all to authenticated
  using (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id))
  with check (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id));

-- Preços: equipe lê; dono/admin grava.
drop policy if exists "tecos settings select" on public.tecos_org_settings;
create policy "tecos settings select" on public.tecos_org_settings
  for select to authenticated using (tecos_private.is_member(organization_id));
drop policy if exists "tecos settings write" on public.tecos_org_settings;
create policy "tecos settings write" on public.tecos_org_settings
  for all to authenticated
  using (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id))
  with check (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id));

-- Dados de pagamento: somente dono/admin (técnicos nunca veem).
drop policy if exists "tecos payment admin all" on public.tecos_org_payment_settings;
create policy "tecos payment admin all" on public.tecos_org_payment_settings
  for all to authenticated
  using (tecos_private.is_member(organization_id, array['owner','admin']))
  with check (tecos_private.is_member(organization_id, array['owner','admin']) and tecos_private.org_writable(organization_id));

-- ---------------------------------------------------------------------
-- RPC: criar empresa (quem chama vira dono; 14 dias de teste)
-- ---------------------------------------------------------------------
create or replace function public.tecos_create_organization(
  _name text,
  _document text default '',
  _email text default '',
  _phone text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org uuid;
begin
  if v_uid is null then
    raise exception 'Faça login para criar a empresa.';
  end if;
  if char_length(btrim(coalesce(_name, ''))) < 2 then
    raise exception 'Informe o nome da empresa.';
  end if;
  if exists (select 1 from public.tecos_org_members where user_id = v_uid) then
    raise exception 'Esta conta já pertence a uma empresa.';
  end if;

  insert into public.tecos_organizations(name, document, email, phone, created_by)
  values (btrim(_name), btrim(coalesce(_document, '')), btrim(coalesce(_email, '')), btrim(coalesce(_phone, '')), v_uid)
  returning id into v_org;

  insert into public.tecos_org_members(organization_id, user_id, role) values (v_org, v_uid, 'owner');
  insert into public.tecos_subscriptions(organization_id, plan_id, status, trial_ends_at)
  values (v_org, 'trial', 'trial', now() + interval '14 days');
  insert into public.tecos_org_settings(organization_id) values (v_org);
  insert into public.tecos_org_payment_settings(organization_id) values (v_org);

  return v_org;
end;
$$;

-- RPC: próximo número de OS da empresa (sequência no servidor, sem conflito entre empresas)
create or replace function public.tecos_next_ticket_code(_org uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  if not tecos_private.is_member(_org, array['owner','admin']) then
    raise exception 'Sem permissão para criar chamados nesta empresa.';
  end if;
  if not tecos_private.org_writable(_org) then
    raise exception 'Licença inativa ou período de teste encerrado.';
  end if;
  update public.tecos_organizations set ticket_seq = ticket_seq + 1 where id = _org returning ticket_seq into v_n;
  return 'OS-' || v_n;
end;
$$;

revoke execute on function public.tecos_create_organization(text, text, text, text) from public, anon;
grant execute on function public.tecos_create_organization(text, text, text, text) to authenticated;
revoke execute on function public.tecos_next_ticket_code(uuid) from public, anon;
grant execute on function public.tecos_next_ticket_code(uuid) to authenticated;

-- Plano inicial de teste. Os planos pagos são criados quando o preço for definido.
insert into public.tecos_plans(id, name, description, monthly_price, max_technicians, max_tickets_month)
values ('trial', 'Teste gratuito', 'Período de avaliação de 14 dias.', 0, 3, 100)
on conflict (id) do nothing;

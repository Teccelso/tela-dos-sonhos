\set ON_ERROR_STOP on

-- Harness PostgreSQL isolado para validar a migration de logs e fluxo de status.
-- Reproduz somente as dependências mínimas usadas pela migration.
create schema auth;
create schema private;

create role authenticated nologin;
create role anon nologin;

create table auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create table public.profiles (
  id uuid primary key references auth.users(id),
  full_name text,
  email text
);
create table public.user_account_types (
  user_id uuid not null,
  account_type text not null
);
create table public.user_access_settings (
  user_id uuid primary key,
  blocked boolean default false,
  removed_at timestamptz
);

create or replace function private.is_master()
returns boolean language sql stable as $$ select false $$;
create or replace function private.technician_can_view_ticket_payload(jsonb)
returns boolean language sql stable as $$ select true $$;

create table public.linkinnova_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_code text not null,
  payload jsonb not null default '{}'::jsonb,
  assigned_technician_id uuid,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

-- O banco real já possui o trigger de proteção do técnico. Criamos o ponto de
-- extensão no harness e deixamos a migration substituir a implementação.
create or replace function private.enforce_linkinnova_technician_ticket_update()
returns trigger language plpgsql as $$ begin return new; end $$;
create trigger enforce_technician_ticket_update
before update of payload on public.linkinnova_tickets
for each row execute function private.enforce_linkinnova_technician_ticket_update();

grant usage on schema auth, private, public to authenticated;
grant execute on function auth.uid() to authenticated;
grant execute on function private.is_master() to authenticated;
grant execute on function private.technician_can_view_ticket_payload(jsonb) to authenticated;
grant select, update on public.linkinnova_tickets to authenticated;
grant select on public.user_account_types, public.user_access_settings to authenticated;

insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111');
insert into public.profiles(id, full_name, email)
values ('11111111-1111-4111-8111-111111111111', 'Técnico de Teste', 'tecnico@example.test');
insert into public.user_account_types(user_id, account_type)
values ('11111111-1111-4111-8111-111111111111', 'tecnico');

\i supabase/migrations/20261221140000_add_ticket_logs_and_resolution_workflow.sql

-- A migration deve criar tabela, RLS, políticas e auditoria automática.
do $$
begin
  if to_regclass('public.linkinnova_ticket_logs') is null then
    raise exception 'Tabela de logs não foi criada';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.linkinnova_ticket_logs'::regclass) then
    raise exception 'RLS não foi habilitado na tabela de logs';
  end if;
  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.linkinnova_tickets'::regclass
      and tgname = 'audit_linkinnova_ticket_status'
      and not tgisinternal
  ) then
    raise exception 'Trigger de auditoria de status não foi criado';
  end if;
  if has_table_privilege('authenticated', 'public.linkinnova_ticket_logs', 'UPDATE')
     or has_table_privilege('authenticated', 'public.linkinnova_ticket_logs', 'DELETE') then
    raise exception 'Logs não podem conceder UPDATE ou DELETE ao usuário autenticado';
  end if;
end $$;

-- Criar chamado: o evento de abertura deve ser gravado automaticamente.
insert into public.linkinnova_tickets
  (id, ticket_code, payload, assigned_technician_id, created_by)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'OS-TESTE-001',
   '{"status":"aberto"}'::jsonb,
   '11111111-1111-4111-8111-111111111111',
   '11111111-1111-4111-8111-111111111111');

do $$
begin
  if (select count(*) from public.linkinnova_ticket_logs
      where ticket_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
        and event_type = 'created') <> 1 then
    raise exception 'A abertura do chamado não foi auditada';
  end if;
end $$;

-- Executar transições com identidade autenticada de técnico atribuído.
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
set role authenticated;

update public.linkinnova_tickets
set payload = payload || '{"status":"deslocamento","startTravelAt":"2026-12-21T12:00:00Z"}'::jsonb
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update public.linkinnova_tickets
set payload = payload || '{"status":"atendimento","arrivedAt":"2026-12-21T12:15:00Z","hoursAuto":true}'::jsonb
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update public.linkinnova_tickets
set payload = payload || '{"status":"aguardando_cliente"}'::jsonb
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update public.linkinnova_tickets
set payload = payload || '{"status":"atendimento"}'::jsonb
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update public.linkinnova_tickets
set payload = payload || jsonb_build_object(
  'status', 'resolvido',
  'finishedAt', '2026-12-21T13:00:00Z',
  'closureNotes', 'Teste de solução concluído',
  'signedBy', 'Cliente de Teste',
  'technicianSignedBy', 'Técnico de Teste',
  'signatureDataUrl', 'data:image/png;base64,AAAA',
  'technicianSignatureDataUrl', 'data:image/png;base64,AAAA',
  'hoursAuto', true
)
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

update public.linkinnova_tickets
set payload = payload || '{"status":"finalizado"}'::jsonb
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

-- Nota manual: autor e data devem ser preenchidos pelo banco; edição/exclusão
-- ficam bloqueadas por privilégios e RLS.
insert into public.linkinnova_ticket_logs(ticket_id, ticket_code, event_type, message)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'OS-TESTE-001', 'note', 'Teste de observação manual');

do $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.linkinnova_ticket_logs
  where ticket_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  if v_count <> 8 then
    raise exception 'Esperados 8 eventos (abertura, seis transições e uma nota); encontrados %', v_count;
  end if;
  if not exists (
    select 1 from public.linkinnova_ticket_logs
    where ticket_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      and event_type = 'note'
      and actor_name = 'Técnico de Teste'
  ) then
    raise exception 'Observação manual não registrou o autor corretamente';
  end if;
  if (select payload ->> 'status' from public.linkinnova_tickets
      where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') <> 'finalizado' then
    raise exception 'Fluxo não chegou ao status Finalizado';
  end if;
end $$;

reset role;

-- Ausente e Cancelado, gravando junto os dados do formulário.
\i supabase/migrations/20261221230000_allow_technician_absent_and_cancel.sql

insert into public.linkinnova_tickets
  (id, ticket_code, payload, assigned_technician_id, created_by)
values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'OS-TESTE-002',
   '{"status":"atendimento"}'::jsonb,
   '11111111-1111-4111-8111-111111111111',
   '11111111-1111-4111-8111-111111111111');

set role authenticated;

update public.linkinnova_tickets
set payload = payload || '{"status":"ausente","closureNotes":"","signedBy":"Cliente","signatureDataUrl":"","tolls":[],"parkings":[]}'::jsonb
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

update public.linkinnova_tickets
set payload = payload || '{"status":"atendimento"}'::jsonb
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

update public.linkinnova_tickets
set payload = payload || '{"status":"aguardando_peca","closureNotes":"Falta a fonte"}'::jsonb
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

update public.linkinnova_tickets
set payload = payload || '{"status":"atendimento"}'::jsonb
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

update public.linkinnova_tickets
set payload = payload || '{"status":"cancelado","closureNotes":"Cliente desistiu"}'::jsonb
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

-- Um chamado cancelado não pode ser reaberto pelo técnico.
do $$
begin
  update public.linkinnova_tickets
  set payload = payload || '{"status":"atendimento"}'::jsonb
  where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  raise exception 'Técnico conseguiu reabrir chamado cancelado';
exception when insufficient_privilege then null;
end $$;

reset role;
select 'OK: migration, RLS, auditoria, observação e fluxo de status validados.' as resultado;

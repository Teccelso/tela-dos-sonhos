-- Inventario seguro de dispositivos Deskinnova.
-- O agente acessa estas tabelas somente por Edge Functions com service role.
-- O navegador autenticado recebe apenas leitura/gestao administrativa via RLS.

create table if not exists public.managed_devices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 120),
  platform text not null check (platform in ('windows', 'android', 'ios')),
  os_version text not null check (char_length(os_version) between 1 and 80),
  agent_version text not null check (char_length(agent_version) between 1 and 40),
  manufacturer text,
  model text,
  credential_hash text not null unique,
  status text not null default 'active' check (status in ('active', 'revoked')),
  paired_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint managed_devices_id_company_unique unique (id, company_id)
);

create table if not exists public.device_pairing_codes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_device_id uuid,
  created_at timestamptz not null default now(),
  constraint device_pairing_codes_expiry_check check (expires_at > created_at),
  constraint device_pairing_codes_consumed_device_fkey
    foreign key (consumed_device_id) references public.managed_devices(id) on delete set null
);

create table if not exists public.device_inventory_snapshots (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  device_id uuid not null,
  inventory jsonb not null check (jsonb_typeof(inventory) = 'object'),
  collected_at timestamptz not null,
  received_at timestamptz not null default now(),
  constraint device_inventory_snapshots_device_company_fkey
    foreign key (device_id, company_id)
    references public.managed_devices(id, company_id) on delete cascade
);

create index if not exists managed_devices_company_status_idx
  on public.managed_devices (company_id, status, last_seen_at desc);

create index if not exists device_pairing_codes_company_expiry_idx
  on public.device_pairing_codes (company_id, expires_at desc)
  where consumed_at is null;

create index if not exists device_inventory_snapshots_device_collected_idx
  on public.device_inventory_snapshots (device_id, collected_at desc);

alter table public.tickets
  add column if not exists device_id uuid;

alter table public.tickets
  add constraint tickets_device_company_fkey
  foreign key (device_id, company_id)
  references public.managed_devices(id, company_id)
  on delete set null (device_id);

create index if not exists tickets_device_id_idx
  on public.tickets (device_id)
  where device_id is not null;

alter table public.managed_devices enable row level security;
alter table public.device_pairing_codes enable row level security;
alter table public.device_inventory_snapshots enable row level security;

drop policy if exists "Company admins read managed devices" on public.managed_devices;
create policy "Company admins read managed devices"
on public.managed_devices for select to authenticated
using (
  (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
)
);

drop policy if exists "Company admins update managed devices" on public.managed_devices;
create policy "Company admins update managed devices"
on public.managed_devices for update to authenticated
using (
  (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
)
)
with check (
  (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
)
);

drop policy if exists "Company admins manage device pairing codes" on public.device_pairing_codes;
create policy "Company admins manage device pairing codes"
on public.device_pairing_codes for all to authenticated
using (
  (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
)
)
with check (
  (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
)
);

drop policy if exists "Company admins read device inventory" on public.device_inventory_snapshots;
create policy "Company admins read device inventory"
on public.device_inventory_snapshots for select to authenticated
using (
  (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
)
);

comment on table public.managed_devices is
  'Dispositivos autorizados do agente Deskinnova. Credenciais armazenadas somente como hash.';
comment on table public.device_pairing_codes is
  'Códigos temporários de pareamento armazenados somente como hash e consumidos uma única vez.';
comment on table public.device_inventory_snapshots is
  'Snapshots mínimos de inventário recebidos de dispositivos autenticados.';

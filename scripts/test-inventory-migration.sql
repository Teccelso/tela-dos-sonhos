-- Minimal PostgreSQL fixture for syntax/constraint/RLS validation of the
-- Deskinnova inventory migration. Isolated CI data; never production.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create schema private;
create table auth.users (id uuid primary key);
create or replace function auth.uid()
returns uuid language sql stable as $$ select null::uuid $$;
create table public.companies (id uuid primary key default gen_random_uuid());
create table public.user_account_types (
  user_id uuid not null primary key,
  account_type text not null check (account_type in ('admin','adquirente','cliente','tecnico')),
  created_at timestamptz not null default now()
);
create or replace function private.is_master()
returns boolean language sql stable as $$ select false $$;
create or replace function private.is_acquirer_company_member(uuid)
returns boolean language sql stable as $$ select false $$;
create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id)
);

\ir ../supabase/migrations/20261206230000_add_secure_device_inventory.sql

do $$
begin
  if to_regclass('public.managed_devices') is null
     or to_regclass('public.device_pairing_codes') is null
     or to_regclass('public.device_inventory_snapshots') is null then
    raise exception 'Inventory tables were not created';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.managed_devices'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.device_pairing_codes'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.device_inventory_snapshots'::regclass) then
    raise exception 'RLS is not enabled on every inventory table';
  end if;
  if not exists (select 1 from information_schema.columns
    where table_schema='public' and table_name='tickets' and column_name='device_id') then
    raise exception 'tickets.device_id was not created';
  end if;
end
$$;

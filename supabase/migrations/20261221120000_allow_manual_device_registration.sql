-- Permite registrar equipamentos manualmente sem criar uma credencial de agente.
-- Dispositivos já pareados permanecem como enrollment_method='agent'.
alter table public.managed_devices
  alter column credential_hash drop not null;

alter table public.managed_devices
  add column if not exists enrollment_method text not null default 'agent';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'managed_devices_enrollment_method_check'
      and conrelid = 'public.managed_devices'::regclass
  ) then
    alter table public.managed_devices
      add constraint managed_devices_enrollment_method_check
      check (enrollment_method in ('agent', 'manual'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'managed_devices_credential_enrollment_check'
      and conrelid = 'public.managed_devices'::regclass
  ) then
    alter table public.managed_devices
      add constraint managed_devices_credential_enrollment_check
      check (
        (enrollment_method = 'agent' and credential_hash is not null)
        or (enrollment_method = 'manual' and credential_hash is null)
      );
  end if;
end
$$;

drop policy if exists "Company admins manually register devices" on public.managed_devices;
create policy "Company admins manually register devices"
on public.managed_devices for insert to authenticated
with check (
  (enrollment_method = 'manual' and credential_hash is null)
  and (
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

comment on column public.managed_devices.enrollment_method is
  'Origem do cadastro: agent (agente pareado) ou manual (registro sem telemetria).';

notify pgrst, 'reload schema';

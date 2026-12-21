-- Secure inventory agent: indexes for one-time pairing and recent device snapshots.
create index if not exists managed_devices_company_status_seen_idx
  on public.managed_devices (company_id, status, last_seen_at desc);
create index if not exists device_pairing_codes_pending_lookup_idx
  on public.device_pairing_codes (code_hash, expires_at)
  where consumed_at is null;
create index if not exists device_inventory_snapshots_device_received_idx
  on public.device_inventory_snapshots (device_id, received_at desc);

comment on column public.managed_devices.credential_hash is
  'SHA-256 hash of the per-device bearer credential. The raw credential is returned only once at pairing.';
comment on table public.device_inventory_snapshots is
  'Minimal hardware/OS snapshots sent over HTTPS by paired agents. Company and device IDs are derived server-side.';

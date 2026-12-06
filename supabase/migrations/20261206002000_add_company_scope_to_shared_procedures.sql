-- Permite separar procedimentos por empresa, mantendo procedimentos gerais.
alter table public.shared_procedures
  add column if not exists company_id uuid,
  add column if not exists company_name text;

create index if not exists shared_procedures_company_id_updated_at_idx
  on public.shared_procedures (company_id, updated_at desc);

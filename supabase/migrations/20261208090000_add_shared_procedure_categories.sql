-- Cadastro persistente de categorias de procedimentos, separado dos procedimentos.
create table if not exists public.shared_procedure_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 2),
  company_id uuid null,
  company_name text null,
  created_at timestamptz not null default now()
);

create unique index if not exists shared_procedure_categories_scope_name_uidx
  on public.shared_procedure_categories (
    coalesce(company_id, '00000000-0000-0000-0000-000000000000'::uuid),
    lower(trim(name))
  );

alter table public.shared_procedure_categories enable row level security;

drop policy if exists "Authenticated users can read procedure categories" on public.shared_procedure_categories;
create policy "Authenticated users can read procedure categories"
  on public.shared_procedure_categories for select to authenticated
  using (true);

drop policy if exists "Authenticated users can create procedure categories" on public.shared_procedure_categories;
create policy "Authenticated users can create procedure categories"
  on public.shared_procedure_categories for insert to authenticated
  with check (true);

drop policy if exists "Authenticated users can update procedure categories" on public.shared_procedure_categories;
create policy "Authenticated users can update procedure categories"
  on public.shared_procedure_categories for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated users can delete procedure categories" on public.shared_procedure_categories;
create policy "Authenticated users can delete procedure categories"
  on public.shared_procedure_categories for delete to authenticated
  using (true);

grant select, insert, update, delete on public.shared_procedure_categories to authenticated;

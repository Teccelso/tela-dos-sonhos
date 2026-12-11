-- Estrutura inicial do módulo NFS-e. Não realiza emissão nem guarda credenciais de provedor.
create table if not exists public.linkinnova_nfse_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  legal_name text not null default '',
  cnpj text not null default '67030362000104',
  municipal_registration text not null default '',
  city text not null default 'São Paulo',
  state text not null default 'SP',
  tax_regime text not null default 'simples_nacional',
  national_service_code text not null default '01.07.01',
  municipal_service_code text not null default '',
  service_description text not null default 'Suporte técnico em informática',
  iss_rate numeric(7,4),
  environment text not null default 'homologacao' check (environment in ('homologacao','producao')),
  provider text not null default 'nao_configurado' check (provider in ('nao_configurado','emissor_nacional','provedor_api')),
  updated_at timestamptz not null default now()
);

alter table public.linkinnova_nfse_settings enable row level security;

drop policy if exists "Master admins can read NFS-e settings" on public.linkinnova_nfse_settings;
create policy "Master admins can read NFS-e settings"
on public.linkinnova_nfse_settings for select to authenticated
using (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins can insert NFS-e settings" on public.linkinnova_nfse_settings;
create policy "Master admins can insert NFS-e settings"
on public.linkinnova_nfse_settings for insert to authenticated
with check (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins can update NFS-e settings" on public.linkinnova_nfse_settings;
create policy "Master admins can update NFS-e settings"
on public.linkinnova_nfse_settings for update to authenticated
using (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()))
with check (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

create table if not exists public.linkinnova_nfse_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ticket_code text not null,
  recipient_name text not null default '',
  recipient_document text not null default '',
  service_description text not null default '',
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'rascunho' check (status in ('rascunho','aguardando_configuracao','enviando','autorizada','rejeitada','cancelamento_solicitado','cancelada')),
  provider_reference text,
  invoice_number text,
  verification_code text,
  pdf_url text,
  xml_storage_path text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists linkinnova_nfse_documents_user_created_idx
  on public.linkinnova_nfse_documents (user_id, created_at desc);
create unique index if not exists linkinnova_nfse_documents_provider_reference_idx
  on public.linkinnova_nfse_documents (user_id, provider_reference)
  where provider_reference is not null;

alter table public.linkinnova_nfse_documents enable row level security;

drop policy if exists "Master admins can read NFS-e documents" on public.linkinnova_nfse_documents;
create policy "Master admins can read NFS-e documents"
on public.linkinnova_nfse_documents for select to authenticated
using (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins can insert NFS-e documents" on public.linkinnova_nfse_documents;
create policy "Master admins can insert NFS-e documents"
on public.linkinnova_nfse_documents for insert to authenticated
with check (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins can update NFS-e documents" on public.linkinnova_nfse_documents;
create policy "Master admins can update NFS-e documents"
on public.linkinnova_nfse_documents for update to authenticated
using (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()))
with check (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));


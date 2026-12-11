-- Evolução da trilha de auditoria NFS-e; não armazena certificados ou segredos.
alter table public.linkinnova_nfse_documents
  add column if not exists dps_number text,
  add column if not exists access_key text,
  add column if not exists authorized_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists idempotency_key text;

create unique index if not exists linkinnova_nfse_documents_user_idempotency_idx
  on public.linkinnova_nfse_documents (user_id, idempotency_key)
  where idempotency_key is not null;

create unique index if not exists linkinnova_nfse_documents_access_key_idx
  on public.linkinnova_nfse_documents (access_key)
  where access_key is not null;

create table if not exists public.linkinnova_nfse_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_id uuid not null references public.linkinnova_nfse_documents(id) on delete cascade,
  event_type text not null check (event_type in ('rascunho','validacao','transmissao','consulta','autorizacao','rejeicao','cancelamento','substituicao')),
  status text not null,
  protocol text,
  response_code text,
  message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists linkinnova_nfse_events_document_created_idx
  on public.linkinnova_nfse_events (document_id, created_at desc);

alter table public.linkinnova_nfse_events enable row level security;

drop policy if exists "Master admins can read NFS-e events" on public.linkinnova_nfse_events;
create policy "Master admins can read NFS-e events"
on public.linkinnova_nfse_events for select to authenticated
using (
  user_id = auth.uid()
  and exists (select 1 from public.master_admins m where m.user_id = auth.uid())
);

-- Escrita de eventos ficará restrita ao backend com service role; não criar política
-- de INSERT para authenticated. Nunca registrar XML integral, certificado ou senha.

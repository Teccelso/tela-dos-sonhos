-- Dados bancários e chave Pix usados nos documentos de faturamento da Link Innova.
create table if not exists public.linkinnova_payment_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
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
alter table public.linkinnova_payment_settings enable row level security;

drop policy if exists "Master admins can read Link Innova payment settings" on public.linkinnova_payment_settings;
create policy "Master admins can read Link Innova payment settings"
on public.linkinnova_payment_settings for select to authenticated
using (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins can insert Link Innova payment settings" on public.linkinnova_payment_settings;
create policy "Master admins can insert Link Innova payment settings"
on public.linkinnova_payment_settings for insert to authenticated
with check (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

drop policy if exists "Master admins can update Link Innova payment settings" on public.linkinnova_payment_settings;
create policy "Master admins can update Link Innova payment settings"
on public.linkinnova_payment_settings for update to authenticated
using (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()))
with check (user_id = auth.uid() and exists (select 1 from public.master_admins m where m.user_id = auth.uid()));

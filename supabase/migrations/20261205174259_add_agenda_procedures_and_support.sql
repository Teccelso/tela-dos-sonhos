-- Agenda, lembretes, procedimentos compartilhados e contatos de suporte.
-- Mantém as tabelas existentes e adiciona apenas estruturas novas.

create table if not exists public.shared_procedures (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 2 and 160),
  category text not null default 'Geral',
  content text not null default '',
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.shared_procedures enable row level security;
drop policy if exists "Authenticated users can read shared procedures" on public.shared_procedures;
create policy "Authenticated users can read shared procedures" on public.shared_procedures for select to authenticated using (true);
drop policy if exists "Authenticated users can create shared procedures" on public.shared_procedures;
create policy "Authenticated users can create shared procedures" on public.shared_procedures for insert to authenticated with check (auth.uid() = created_by);
drop policy if exists "Authenticated users can edit shared procedures" on public.shared_procedures;
create policy "Authenticated users can edit shared procedures" on public.shared_procedures for update to authenticated using (true) with check (true);
drop policy if exists "Authenticated users can delete shared procedures" on public.shared_procedures;
create policy "Authenticated users can delete shared procedures" on public.shared_procedures for delete to authenticated using (true);

create table if not exists public.support_contacts (
  id boolean primary key default true check (id = true),
  phone text not null default '',
  email text not null default '',
  whatsapp text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.support_contacts enable row level security;
drop policy if exists "Authenticated users can read support contacts" on public.support_contacts;
create policy "Authenticated users can read support contacts" on public.support_contacts for select to authenticated using (true);
drop policy if exists "Master admins manage support contacts" on public.support_contacts;
create policy "Master admins manage support contacts" on public.support_contacts for all to authenticated
using (exists (select 1 from public.master_admins m where m.user_id = (select auth.uid())))
with check (exists (select 1 from public.master_admins m where m.user_id = (select auth.uid())));

create table if not exists public.ticket_reminders (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  appointment_at timestamptz not null,
  minutes_before integer not null check (minutes_before between 1 and 10080),
  remind_at timestamptz not null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ticket_reminders_ticket_user_appointment_lead_key unique (ticket_id,user_id,appointment_at,minutes_before)
);
alter table public.ticket_reminders add column if not exists appointment_at timestamptz;
update public.ticket_reminders
set appointment_at = coalesce(appointment_at, remind_at + make_interval(mins => minutes_before), now())
where appointment_at is null;
alter table public.ticket_reminders alter column appointment_at set not null;
alter table public.ticket_reminders drop constraint if exists ticket_reminders_ticket_id_user_id_minutes_before_key;
alter table public.ticket_reminders drop constraint if exists ticket_reminders_ticket_user_appointment_lead_key;
alter table public.ticket_reminders add constraint ticket_reminders_ticket_user_appointment_lead_key unique (ticket_id,user_id,appointment_at,minutes_before);
alter table public.ticket_reminders enable row level security;
drop policy if exists "Technicians read own ticket reminders" on public.ticket_reminders;
create policy "Technicians read own ticket reminders" on public.ticket_reminders for select to authenticated
using (user_id = (select auth.uid()) or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid())));
drop policy if exists "Technicians create own assigned ticket reminders" on public.ticket_reminders;
drop policy if exists "Technicians and masters create ticket reminders" on public.ticket_reminders;
create policy "Technicians and masters create ticket reminders" on public.ticket_reminders for insert to authenticated
with check (
  (user_id = (select auth.uid()) and exists (select 1 from public.tickets t where t.id = ticket_id and t.assigned_technician_id = (select auth.uid())))
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
);
drop policy if exists "Technicians update own ticket reminders" on public.ticket_reminders;
create policy "Technicians update own ticket reminders" on public.ticket_reminders for update to authenticated
using (user_id = (select auth.uid()) or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid())))
with check (user_id = (select auth.uid()) or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid())));
drop policy if exists "Technicians delete own ticket reminders" on public.ticket_reminders;
create policy "Technicians delete own ticket reminders" on public.ticket_reminders for delete to authenticated
using (user_id = (select auth.uid()) or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid())));

-- Agenda do painel local Link Innova/TecOS: relaciona chamados pelo identificador local e e-mail do técnico.
create table if not exists public.ticket_agenda_items (
  id uuid primary key default gen_random_uuid(),
  ticket_ref text not null unique,
  title text not null default '',
  client text not null default '',
  location text not null default '',
  technician_name text not null default '',
  technician_email text not null,
  scheduled_at timestamptz not null,
  reminder_minutes_before integer check (reminder_minutes_before between 1 and 10080),
  remind_at timestamptz,
  notified_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ticket_agenda_items enable row level security;
drop policy if exists "Users read their agenda items" on public.ticket_agenda_items;
create policy "Users read their agenda items" on public.ticket_agenda_items for select to authenticated
using (
  lower(technician_email) = lower(coalesce((select auth.jwt())->>'email',''))
  or created_by = (select auth.uid())
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
);
drop policy if exists "Users create their agenda items" on public.ticket_agenda_items;
create policy "Users create their agenda items" on public.ticket_agenda_items for insert to authenticated
with check (
  created_by = (select auth.uid())
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
);
drop policy if exists "Users update their agenda items" on public.ticket_agenda_items;
create policy "Users update their agenda items" on public.ticket_agenda_items for update to authenticated
using (
  lower(technician_email) = lower(coalesce((select auth.jwt())->>'email',''))
  or created_by = (select auth.uid())
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
)
with check (
  lower(technician_email) = lower(coalesce((select auth.jwt())->>'email',''))
  or created_by = (select auth.uid())
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
);
drop policy if exists "Users delete their agenda items" on public.ticket_agenda_items;
create policy "Users delete their agenda items" on public.ticket_agenda_items for delete to authenticated
using (
  created_by = (select auth.uid())
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
);

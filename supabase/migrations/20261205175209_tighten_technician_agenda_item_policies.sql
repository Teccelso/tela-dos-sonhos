-- Restringe a criação e reatribuição de itens de agenda aos próprios técnicos ou ao Master.
drop policy if exists "Users create their agenda items" on public.ticket_agenda_items;
create policy "Users create their agenda items" on public.ticket_agenda_items for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    lower(technician_email) = lower(coalesce((select auth.jwt())->>'email',''))
    or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
  )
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
  or exists (select 1 from public.master_admins m where m.user_id = (select auth.uid()))
);

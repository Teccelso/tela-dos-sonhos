-- Evita que vínculos antigos de company_members/adquirente contornem o escopo individual dos técnicos.

drop policy if exists "Company members read only their company" on public.companies;
create policy "Company members read only their company"
on public.companies
for select
to authenticated
using (
  exists (
    select 1 from public.company_members cm
    where cm.company_id = companies.id
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
);

drop policy if exists "Company members can read their suborganizations" on public.suborganizations;
create policy "Company members can read their suborganizations"
on public.suborganizations
for select
to authenticated
using (
  exists (
    select 1 from public.company_members cm
    where cm.company_id = suborganizations.company_id
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
);

drop policy if exists "Company members and authorized technicians can view tickets" on public.tickets;
create policy "Company members and authorized technicians can view tickets"
on public.tickets
for select
to authenticated
using (
  (
    private.user_can_access_page((select auth.uid()), 'chamados')
    or private.user_can_access_page((select auth.uid()), 'painel')
    or private.user_can_access_page((select auth.uid()), 'pagamentos')
  )
  and (
    (
      exists (
        select 1 from public.company_members cm
        where cm.company_id = tickets.company_id
          and cm.user_id = (select auth.uid())
      )
      and not exists (
        select 1 from public.user_account_types uat
        where uat.user_id = (select auth.uid())
          and uat.account_type = 'tecnico'
      )
    )
    or private.technician_can_view_company(company_id)
  )
);

drop policy if exists "Company members can create tickets when tool is enabled" on public.tickets;
create policy "Company members can create tickets when tool is enabled"
on public.tickets
for insert
to authenticated
with check (
  private.user_can_access_page((select auth.uid()), 'chamados')
  and created_by = (select auth.uid())
  and exists (
    select 1 from public.company_members cm
    where cm.company_id = tickets.company_id
      and cm.user_id = (select auth.uid())
  )
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
  and (
    suborganization_id is null
    or exists (
      select 1 from public.suborganizations so
      where so.id = tickets.suborganization_id
        and so.company_id = tickets.company_id
    )
  )
);

drop policy if exists "Read ticket materials within authorized companies" on public.ticket_materials;
create policy "Read ticket materials within authorized companies"
on public.ticket_materials
for select
to authenticated
using (
  exists (
    select 1 from public.tickets t
    where t.id = ticket_materials.ticket_id
      and (
        private.is_master()
        or (
          private.is_acquirer_company_member(t.company_id)
          and not exists (
            select 1 from public.user_account_types uat
            where uat.user_id = (select auth.uid())
              and uat.account_type = 'tecnico'
          )
        )
        or private.technician_can_view_company(t.company_id)
      )
  )
);

drop policy if exists "Insert ticket materials within own tenant" on public.ticket_materials;
create policy "Insert ticket materials within own tenant"
on public.ticket_materials
for insert
to authenticated
with check (
  exists (
    select 1 from public.tickets t
    where t.id = ticket_materials.ticket_id
      and (
        private.is_master()
        or (
          private.is_acquirer_company_member(t.company_id)
          and not exists (
            select 1 from public.user_account_types uat
            where uat.user_id = (select auth.uid())
              and uat.account_type = 'tecnico'
          )
        )
      )
  )
);

drop policy if exists "Acquirers update tickets in their company" on public.tickets;
create policy "Acquirers update tickets in their company"
on public.tickets
for update
to authenticated
using (
  private.is_acquirer_company_member(company_id)
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
  and private.user_can_access_page((select auth.uid()), 'chamados')
)
with check (
  private.is_acquirer_company_member(company_id)
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
  and private.user_can_access_page((select auth.uid()), 'chamados')
);

drop policy if exists "Acquirers update their own company profile" on public.companies;
create policy "Acquirers update their own company profile"
on public.companies
for update
to authenticated
using (
  private.is_acquirer_company_member(id)
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
)
with check (
  private.is_acquirer_company_member(id)
  and not exists (
    select 1 from public.user_account_types uat
    where uat.user_id = (select auth.uid())
      and uat.account_type = 'tecnico'
  )
);

drop policy if exists "Master or own-company acquirer manages suborganizations" on public.suborganizations;
create policy "Master or own-company acquirer manages suborganizations"
on public.suborganizations
for all
to authenticated
using (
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
with check (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
);

drop policy if exists "Master or same-company acquirer manages memberships" on public.company_members;
create policy "Master or same-company acquirer manages memberships"
on public.company_members
for all
to authenticated
using (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
    and user_id <> (select auth.uid())
    and not private.is_master_user(user_id)
    and not private.has_role(user_id, 'admin'::app_role)
  )
)
with check (
  private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
    and user_id <> (select auth.uid())
    and not private.is_master_user(user_id)
    and not private.has_role(user_id, 'admin'::app_role)
  )
);

drop policy if exists "Users and same-company acquirers read memberships" on public.company_members;
create policy "Users and same-company acquirers read memberships"
on public.company_members
for select
to authenticated
using (
  user_id = (select auth.uid())
  or private.is_master()
  or (
    private.is_acquirer_company_member(company_id)
    and not exists (
      select 1 from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
  )
);
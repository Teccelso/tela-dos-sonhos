-- Impede que técnicos consultem ou atualizem chamados de empresas fora do seu escopo autorizado.
-- O acesso é determinado exclusivamente por all_companies ou technician_company_access.
-- company_members não concede acesso de técnico por si só.

create or replace function private.technician_can_view_company(_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    _company_id is not null
    and exists (
      select 1
      from public.companies c
      where c.id = _company_id
        and c.active is true
    )
    and exists (
      select 1
      from public.user_account_types uat
      where uat.user_id = (select auth.uid())
        and uat.account_type = 'tecnico'
    )
    and not exists (
      select 1
      from public.user_access_settings uas
      where uas.user_id = (select auth.uid())
        and (coalesce(uas.blocked, false) or uas.removed_at is not null)
    )
    and (
      exists (
        select 1
        from public.user_access_settings uas
        where uas.user_id = (select auth.uid())
          and coalesce(uas.all_companies, false) is true
      )
      or exists (
        select 1
        from public.technician_company_access tca
        where tca.user_id = (select auth.uid())
          and tca.company_id = _company_id
      )
    );
$$;

create or replace function private.technician_can_view_ticket_payload(_payload jsonb)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_company_id text := nullif(btrim(_payload ->> 'companyId'), '');
begin
  if v_company_id is null
     or v_company_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
    return false;
  end if;

  return private.technician_can_view_company(v_company_id::uuid);
end;
$$;

revoke all on function private.technician_can_view_company(uuid) from public, anon;
revoke all on function private.technician_can_view_ticket_payload(jsonb) from public, anon;
grant execute on function private.technician_can_view_company(uuid) to authenticated;
grant execute on function private.technician_can_view_ticket_payload(jsonb) to authenticated;

-- Leitura: Master vê tudo; técnico vê apenas chamados atribuídos e de empresa autorizada.
drop policy if exists "LinkInnova users read own or assigned tickets"
  on public.linkinnova_tickets;

create policy "LinkInnova master or assigned technician reads authorized company tickets"
on public.linkinnova_tickets
for select
to authenticated
using (
  private.is_master()
  or (
    assigned_technician_id = (select auth.uid())
    and private.technician_can_view_ticket_payload(payload)
  )
);

-- Atualização: aplica o mesmo escopo de empresa além das regras de atribuição e status.
drop policy if exists "LinkInnova master or active assigned technician updates tickets"
  on public.linkinnova_tickets;

create policy "LinkInnova master or active assigned technician updates authorized tickets"
on public.linkinnova_tickets
for update
to authenticated
using (
  private.is_master()
  or (
    assigned_technician_id = (select auth.uid())
    and private.technician_can_view_ticket_payload(payload)
  )
)
with check (
  private.is_master()
  or (
    assigned_technician_id = (select auth.uid())
    and private.technician_can_view_ticket_payload(payload)
  )
);

-- Defesa adicional no trigger: bloqueia atualização mesmo se outra policy for adicionada no futuro.
create or replace function private.enforce_linkinnova_technician_ticket_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_status_before text := old.payload ->> 'status';
  v_status_after text := new.payload ->> 'status';
begin
  if private.is_master() then
    return new;
  end if;

  if v_user_id is null
     or old.assigned_technician_id is distinct from v_user_id
     or new.assigned_technician_id is distinct from old.assigned_technician_id
     or new.created_by is distinct from old.created_by
     or new.ticket_code is distinct from old.ticket_code
     or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Técnico não pode alterar a identificação ou atribuição do chamado.'
      using errcode = '42501';
  end if;

  if not exists (
       select 1 from public.user_account_types uat
       where uat.user_id = v_user_id and uat.account_type = 'tecnico'
     )
     or exists (
       select 1 from public.user_access_settings uas
       where uas.user_id = v_user_id
         and (coalesce(uas.blocked, false) or uas.removed_at is not null)
     ) then
    raise exception 'Acesso do técnico bloqueado ou removido.'
      using errcode = '42501';
  end if;

  if not private.technician_can_view_ticket_payload(old.payload) then
    raise exception 'Este chamado pertence a uma empresa fora do seu acesso autorizado.'
      using errcode = '42501';
  end if;

  if (coalesce(new.payload, '{}'::jsonb) - array[
        'status','startTravelAt','arrivedAt','hoursAuto','finishedAt','signedBy',
        'signerDocument','closureNotes','signatureDataUrl','technicianSignedBy',
        'technicianSignatureDataUrl','tolls','parkings'
      ]::text[])
     is distinct from
     (coalesce(old.payload, '{}'::jsonb) - array[
        'status','startTravelAt','arrivedAt','hoursAuto','finishedAt','signedBy',
        'signerDocument','closureNotes','signatureDataUrl','technicianSignedBy',
        'technicianSignatureDataUrl','tolls','parkings'
      ]::text[]) then
    raise exception 'Técnico só pode alterar o andamento e os dados permitidos de conclusão.'
      using errcode = '42501';
  end if;

  if new.payload is not distinct from old.payload then
    return new;
  end if;

  if v_status_before in ('aberto', 'agendamento') and v_status_after = 'deslocamento' then
    if (new.payload - array['status','startTravelAt']::text[])
       is distinct from (old.payload - array['status','startTravelAt']::text[])
       or nullif(new.payload ->> 'startTravelAt', '') is null then
      raise exception 'Ao iniciar o deslocamento, somente o status e o horário de início podem mudar.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before = 'deslocamento' and v_status_after = 'atendimento' then
    if (new.payload - array['status','arrivedAt','hoursAuto']::text[])
       is distinct from (old.payload - array['status','arrivedAt','hoursAuto']::text[])
       or nullif(new.payload ->> 'arrivedAt', '') is null
       or coalesce((new.payload ->> 'hoursAuto')::boolean, false) is not true then
      raise exception 'Ao iniciar o atendimento, somente o status e os dados de chegada podem mudar.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before = 'atendimento' and v_status_after = 'finalizado' then
    if (new.payload - array[
          'status','finishedAt','signedBy','signerDocument','closureNotes',
          'signatureDataUrl','technicianSignedBy','technicianSignatureDataUrl',
          'arrivedAt','tolls','parkings','hoursAuto'
        ]::text[])
       is distinct from
       (old.payload - array[
          'status','finishedAt','signedBy','signerDocument','closureNotes',
          'signatureDataUrl','technicianSignedBy','technicianSignatureDataUrl',
          'arrivedAt','tolls','parkings','hoursAuto'
        ]::text[])
       or nullif(new.payload ->> 'finishedAt', '') is null
       or nullif(btrim(new.payload ->> 'signedBy'), '') is null
       or nullif(btrim(new.payload ->> 'technicianSignedBy'), '') is null
       or coalesce(new.payload ->> 'signatureDataUrl', '') not like 'data:image/png;base64,%'
       or coalesce(new.payload ->> 'technicianSignatureDataUrl', '') not like 'data:image/png;base64,%'
       or coalesce((new.payload ->> 'hoursAuto')::boolean, false) is not true then
      raise exception 'A conclusão exige o formulário de fechamento e as duas assinaturas.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  raise exception 'Transição de status não permitida para técnico.'
    using errcode = '42501';
end;
$$;

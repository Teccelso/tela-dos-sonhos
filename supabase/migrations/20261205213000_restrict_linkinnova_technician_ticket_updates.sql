-- Protege os chamados do painel LinkInnova contra alterações amplas feitas por técnicos.
-- Master mantém o fluxo administrativo completo. Técnicos só podem avançar as etapas
-- e preencher os dados estritamente necessários ao formulário de conclusão.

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
  -- O Master conserva as permissões administrativas existentes.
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
       select 1
       from public.user_account_types uat
       where uat.user_id = v_user_id
         and uat.account_type = 'tecnico'
     )
     or exists (
       select 1
       from public.user_access_settings uas
       where uas.user_id = v_user_id
         and (coalesce(uas.blocked, false) or uas.removed_at is not null)
     ) then
    raise exception 'Acesso do técnico bloqueado ou removido.'
      using errcode = '42501';
  end if;

  -- Nenhuma outra chave do payload pode ser modificada pelo técnico.
  if (coalesce(new.payload, '{}'::jsonb) - array[
        'status',
        'startTravelAt',
        'arrivedAt',
        'hoursAuto',
        'finishedAt',
        'signedBy',
        'signerDocument',
        'closureNotes',
        'signatureDataUrl',
        'technicianSignedBy',
        'technicianSignatureDataUrl',
        'tolls',
        'parkings'
      ]::text[])
     is distinct from
     (coalesce(old.payload, '{}'::jsonb) - array[
        'status',
        'startTravelAt',
        'arrivedAt',
        'hoursAuto',
        'finishedAt',
        'signedBy',
        'signerDocument',
        'closureNotes',
        'signatureDataUrl',
        'technicianSignedBy',
        'technicianSignatureDataUrl',
        'tolls',
        'parkings'
      ]::text[]) then
    raise exception 'Técnico só pode alterar o andamento e os dados permitidos de conclusão.'
      using errcode = '42501';
  end if;

  -- Atualização sem mudança do payload não concede permissão para editar outros campos.
  if new.payload is not distinct from old.payload then
    return new;
  end if;

  -- Iniciar deslocamento: somente status e horário de início.
  if v_status_before in ('aberto', 'agendamento')
     and v_status_after = 'deslocamento' then
    if (new.payload - array['status', 'startTravelAt']::text[])
       is distinct from
       (old.payload - array['status', 'startTravelAt']::text[])
       or nullif(new.payload ->> 'startTravelAt', '') is null then
      raise exception 'Ao iniciar o deslocamento, somente o status e o horário de início podem mudar.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Chegada ao local: somente status, horário de chegada e cálculo automático.
  if v_status_before = 'deslocamento'
     and v_status_after = 'atendimento' then
    if (new.payload - array['status', 'arrivedAt', 'hoursAuto']::text[])
       is distinct from
       (old.payload - array['status', 'arrivedAt', 'hoursAuto']::text[])
       or nullif(new.payload ->> 'arrivedAt', '') is null
       or coalesce((new.payload ->> 'hoursAuto')::boolean, false) is not true then
      raise exception 'Ao iniciar o atendimento, somente o status e os dados de chegada podem mudar.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Conclusão: permite somente os dados do formulário de fechamento já existente.
  if v_status_before = 'atendimento'
     and v_status_after = 'finalizado' then
    if (new.payload - array[
          'status',
          'finishedAt',
          'signedBy',
          'signerDocument',
          'closureNotes',
          'signatureDataUrl',
          'technicianSignedBy',
          'technicianSignatureDataUrl',
          'arrivedAt',
          'tolls',
          'parkings',
          'hoursAuto'
        ]::text[])
       is distinct from
       (old.payload - array[
          'status',
          'finishedAt',
          'signedBy',
          'signerDocument',
          'closureNotes',
          'signatureDataUrl',
          'technicianSignedBy',
          'technicianSignatureDataUrl',
          'arrivedAt',
          'tolls',
          'parkings',
          'hoursAuto'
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

drop trigger if exists enforce_linkinnova_technician_ticket_update
  on public.linkinnova_tickets;

create trigger enforce_linkinnova_technician_ticket_update
before update on public.linkinnova_tickets
for each row
execute function private.enforce_linkinnova_technician_ticket_update();

-- Uma sessão de técnico bloqueada/removida não pode continuar atualizando chamados
-- usando um token que ainda esteja válido.
drop policy if exists "LinkInnova master or assigned technician updates tickets"
  on public.linkinnova_tickets;

create policy "LinkInnova master or active assigned technician updates tickets"
on public.linkinnova_tickets
for update
to authenticated
using (
  private.is_master()
  or (
    assigned_technician_id = (select auth.uid())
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
  )
)
with check (
  private.is_master()
  or (
    assigned_technician_id = (select auth.uid())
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
  )
);

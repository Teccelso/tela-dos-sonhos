-- Permite ao técnico marcar Ausente ou Cancelado e salvar os dados do formulário ao interromper o atendimento.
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
  if private.is_master() then return new; end if;

  if v_user_id is null
     or old.assigned_technician_id is distinct from v_user_id
     or new.assigned_technician_id is distinct from old.assigned_technician_id
     or new.created_by is distinct from old.created_by
     or new.ticket_code is distinct from old.ticket_code
     or new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Técnico não pode alterar a identificação ou atribuição do chamado.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.user_account_types uat where uat.user_id = v_user_id and uat.account_type = 'tecnico')
     or exists (select 1 from public.user_access_settings uas where uas.user_id = v_user_id and (coalesce(uas.blocked, false) or uas.removed_at is not null))
     or not private.technician_can_view_ticket_payload(old.payload) then
    raise exception 'Acesso do técnico bloqueado ou chamado fora do escopo autorizado.' using errcode = '42501';
  end if;

  if (coalesce(new.payload, '{}'::jsonb) - array[
      'status','startTravelAt','arrivedAt','hoursAuto','finishedAt','signedBy','signerDocument',
      'closureNotes','signatureDataUrl','technicianSignedBy','technicianSignatureDataUrl','tolls','parkings'
    ]::text[])
    is distinct from
    (coalesce(old.payload, '{}'::jsonb) - array[
      'status','startTravelAt','arrivedAt','hoursAuto','finishedAt','signedBy','signerDocument',
      'closureNotes','signatureDataUrl','technicianSignedBy','technicianSignatureDataUrl','tolls','parkings'
    ]::text[]) then
    raise exception 'Técnico só pode alterar o andamento e os dados permitidos de conclusão.' using errcode = '42501';
  end if;

  if new.payload is not distinct from old.payload then return new; end if;

  if v_status_before in ('aberto','agendamento') and v_status_after = 'deslocamento' then
    if (new.payload - array['status','startTravelAt']::text[]) is distinct from (old.payload - array['status','startTravelAt']::text[])
       or nullif(new.payload ->> 'startTravelAt','') is null then
      raise exception 'Informe o início do deslocamento.' using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before = 'deslocamento' and v_status_after = 'atendimento' then
    if (new.payload - array['status','arrivedAt','hoursAuto']::text[]) is distinct from (old.payload - array['status','arrivedAt','hoursAuto']::text[])
       or nullif(new.payload ->> 'arrivedAt','') is null
       or coalesce((new.payload ->> 'hoursAuto')::boolean,false) is not true then
      raise exception 'Informe a chegada ao local.' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Atendimento interrompido (pendência, ausência ou cancelamento): o formulário pode
  -- gravar junto o relatório, as despesas, as assinaturas e a hora de chegada.
  if v_status_before = 'atendimento' and v_status_after in ('aguardando_cliente','aguardando_peca','ausente','cancelado') then
    if (new.payload - array[
        'status','signedBy','signerDocument','closureNotes','signatureDataUrl',
        'technicianSignedBy','technicianSignatureDataUrl','arrivedAt','tolls','parkings','hoursAuto'
      ]::text[])
      is distinct from
      (old.payload - array[
        'status','signedBy','signerDocument','closureNotes','signatureDataUrl',
        'technicianSignedBy','technicianSignatureDataUrl','arrivedAt','tolls','parkings','hoursAuto'
      ]::text[]) then
      raise exception 'Alteração não permitida ao interromper o atendimento.' using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before in ('aguardando_cliente','aguardando_peca','ausente') and v_status_after = 'atendimento' then
    if (new.payload - array['status']::text[]) is distinct from (old.payload - array['status']::text[]) then
      raise exception 'Ao retomar o atendimento, somente o status pode mudar.' using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before = 'atendimento' and v_status_after = 'resolvido' then
    if (new.payload - array[
        'status','finishedAt','signedBy','signerDocument','closureNotes','signatureDataUrl',
        'technicianSignedBy','technicianSignatureDataUrl','arrivedAt','tolls','parkings','hoursAuto'
      ]::text[])
      is distinct from
      (old.payload - array[
        'status','finishedAt','signedBy','signerDocument','closureNotes','signatureDataUrl',
        'technicianSignedBy','technicianSignatureDataUrl','arrivedAt','tolls','parkings','hoursAuto'
      ]::text[])
      or nullif(new.payload ->> 'finishedAt','') is null
      or nullif(btrim(new.payload ->> 'closureNotes'),'') is null
      or nullif(btrim(new.payload ->> 'signedBy'),'') is null
      or nullif(btrim(new.payload ->> 'technicianSignedBy'),'') is null
      or coalesce(new.payload ->> 'signatureDataUrl','') not like 'data:image/png;base64,%'
      or coalesce(new.payload ->> 'technicianSignatureDataUrl','') not like 'data:image/png;base64,%'
      or coalesce((new.payload ->> 'hoursAuto')::boolean,false) is not true then
      raise exception 'Para marcar como Resolvido, informe a solução e colete as duas assinaturas.' using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before = 'resolvido' and v_status_after = 'finalizado' then
    if (new.payload - array['status']::text[]) is distinct from (old.payload - array['status']::text[])
       or nullif(btrim(old.payload ->> 'closureNotes'),'') is null
       or nullif(btrim(old.payload ->> 'signedBy'),'') is null
       or nullif(btrim(old.payload ->> 'technicianSignedBy'),'') is null
       or coalesce(old.payload ->> 'signatureDataUrl','') not like 'data:image/png;base64,%'
       or coalesce(old.payload ->> 'technicianSignatureDataUrl','') not like 'data:image/png;base64,%' then
      raise exception 'O chamado precisa estar resolvido e assinado antes do encerramento definitivo.' using errcode = '42501';
    end if;
    return new;
  end if;

  raise exception 'Transição de status não permitida para técnico.' using errcode = '42501';
end;
$$;

notify pgrst, 'reload schema';

-- Histórico imutável dos chamados Link Innova e fluxo de status com etapa de resolução.
create table if not exists public.linkinnova_ticket_logs (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.linkinnova_tickets(id) on delete cascade,
  ticket_code text not null,
  actor_id uuid not null default auth.uid() references auth.users(id),
  actor_name text not null default 'Usuário',
  event_type text not null default 'note' check (event_type in ('note','status','created')),
  message text not null check (char_length(btrim(message)) between 1 and 4000),
  old_status text,
  new_status text,
  created_at timestamptz not null default now()
);

create index if not exists linkinnova_ticket_logs_ticket_created_idx
  on public.linkinnova_ticket_logs(ticket_id, created_at asc);

alter table public.linkinnova_ticket_logs enable row level security;
revoke all on public.linkinnova_ticket_logs from anon, public, authenticated;
grant select, insert on public.linkinnova_ticket_logs to authenticated;

drop policy if exists "LinkInnova users read authorized ticket logs" on public.linkinnova_ticket_logs;
create policy "LinkInnova users read authorized ticket logs"
on public.linkinnova_ticket_logs for select to authenticated
using (
  private.is_master()
  or exists (
    select 1 from public.linkinnova_tickets t
    where t.id = ticket_id
      and t.assigned_technician_id = (select auth.uid())
      and private.technician_can_view_ticket_payload(t.payload)
  )
);

drop policy if exists "LinkInnova users add authorized ticket logs" on public.linkinnova_ticket_logs;
create policy "LinkInnova users add authorized ticket logs"
on public.linkinnova_ticket_logs for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and event_type = 'note'
  and old_status is null
  and new_status is null
  and exists (
    select 1 from public.linkinnova_tickets t
    where t.id = linkinnova_ticket_logs.ticket_id
      and linkinnova_ticket_logs.ticket_code = t.ticket_code
      and (
        private.is_master()
        or (
          t.assigned_technician_id = (select auth.uid())
          and private.technician_can_view_ticket_payload(t.payload)
        )
      )
  )
);

create or replace function private.set_linkinnova_ticket_log_actor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'Usuário')
    into new.actor_name
  from public.profiles p
  where p.id = new.actor_id;
  new.actor_name := coalesce(new.actor_name, 'Usuário');
  return new;
end;
$$;

drop trigger if exists set_linkinnova_ticket_log_actor on public.linkinnova_ticket_logs;
create trigger set_linkinnova_ticket_log_actor
before insert on public.linkinnova_ticket_logs
for each row execute function private.set_linkinnova_ticket_log_actor();

create or replace function private.audit_linkinnova_ticket_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_old_status text;
  v_new_status text;
  v_actor_name text;
  v_message text;
  v_event text;
begin
  if tg_op = 'INSERT' then
    v_new_status := new.payload ->> 'status';
    v_event := 'created';
    v_message := 'Chamado criado com status ' || coalesce(v_new_status, 'não informado') || '.';
  else
    v_old_status := old.payload ->> 'status';
    v_new_status := new.payload ->> 'status';
    if v_old_status is not distinct from v_new_status then
      return new;
    end if;
    v_event := 'status';
    v_message := 'Status alterado de ' || coalesce(v_old_status, 'não informado') || ' para ' || coalesce(v_new_status, 'não informado') || '.';
  end if;

  select coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.email), ''), 'Sistema')
    into v_actor_name
  from public.profiles p
  where p.id = v_actor;

  insert into public.linkinnova_ticket_logs
    (ticket_id, ticket_code, actor_id, actor_name, event_type, message, old_status, new_status)
  values
    (new.id, new.ticket_code, coalesce(v_actor, new.created_by), coalesce(v_actor_name, 'Sistema'), v_event, v_message, v_old_status, v_new_status);

  return new;
end;
$$;

drop trigger if exists audit_linkinnova_ticket_status on public.linkinnova_tickets;
create trigger audit_linkinnova_ticket_status
after insert or update of payload on public.linkinnova_tickets
for each row execute function private.audit_linkinnova_ticket_status();

-- O técnico pode pausar por dependência externa, retomar e concluir primeiro como Resolvido.
-- O encerramento definitivo é uma segunda transição, depois do registro de solução e assinaturas.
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

  if v_status_before = 'atendimento' and v_status_after in ('aguardando_cliente','aguardando_peca') then
    if (new.payload - array['status']::text[]) is distinct from (old.payload - array['status']::text[]) then
      raise exception 'Ao aguardar uma dependência, somente o status pode mudar.' using errcode = '42501';
    end if;
    return new;
  end if;

  if v_status_before in ('aguardando_cliente','aguardando_peca') and v_status_after = 'atendimento' then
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

-- Endurecimiento incremental: solo el service role procesa estados de entrega.
-- El checkout y el encolado autenticado permanecen separados.

create or replace function public.enqueue_order_deliveries(_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_order public.orders%rowtype;
  v_admin boolean;
  v_service boolean := coalesce(auth.role(), '') = 'service_role';
  v_item record;
  v_mapping record;
  v_mapping_count integer := 0;
  v_created integer := 0;
  v_blocked integer := 0;
  v_item_provider boolean;
  v_idempotency text;
  v_status text;
  v_reason text;
begin
  if v_actor is null and not v_service then raise exception 'not_authenticated'; end if;
  v_admin := v_service or public.has_role(v_actor, 'admin'::public.app_role);

  select * into v_order from public.orders where id = _order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if not v_admin and v_order.user_id <> v_actor then raise exception 'order_access_denied'; end if;
  if v_order.status <> 'Pago confirmado' then raise exception 'order_payment_not_confirmed'; end if;
  if not v_admin and (coalesce(v_order.wallet_recharged, 0) + coalesce(v_order.wallet_promotional, 0)) < v_order.total then
    raise exception 'manual_payment_requires_admin_confirmation';
  end if;

  for v_item in
    select oi.id, oi.product_id, oi.product_name, oi.quantity
    from public.order_items oi
    where oi.order_id = _order_id
    order by oi.id
  loop
    v_mapping_count := 0;
    v_item_provider := false;

    for v_mapping in
      select ppm.provider, ppm.external_product_id
      from public.provider_product_mappings ppm
      where ppm.product_id = v_item.product_id and ppm.active
      order by case when ppm.provider = 'hexz' then 1 else 2 end
    loop
      v_mapping_count := v_mapping_count + 1;
      v_item_provider := true;
      v_idempotency := 'anitrax-' || v_mapping.provider || '-' || v_item.id::text;
      v_status := 'pending';
      v_reason := null;

      if v_item.quantity <> 1 then
        v_status := 'blocked';
        v_reason := 'provider_quantity_must_be_one';
      end if;

      insert into public.order_deliveries (
        order_id, order_item_id, provider, provider_product_id, player_id,
        quantity, idempotency_key, status, last_error_code, last_error_message
      ) values (
        _order_id, v_item.id, v_mapping.provider, v_mapping.external_product_id, v_order.free_fire_id,
        v_item.quantity, v_idempotency, v_status,
        case when v_status = 'blocked' then 'unsupported_quantity' end,
        v_reason
      ) on conflict (order_item_id, provider) do nothing;

      if found then
        v_created := v_created + 1;
      end if;
    end loop;

    if not v_item_provider then
      v_idempotency := 'anitrax-unmapped-' || v_item.id::text;
      insert into public.order_deliveries (
        order_id, order_item_id, provider, provider_product_id, player_id,
        quantity, idempotency_key, status, last_error_code, last_error_message
      ) values (
        _order_id, v_item.id, 'unmapped', null, v_order.free_fire_id,
        v_item.quantity, v_idempotency, 'blocked', 'missing_provider_mapping',
        'Configura el producto externo antes de habilitar la entrega automática.'
      ) on conflict (order_item_id, provider) do nothing;
      if found then v_blocked := v_blocked + 1; end if;
    end if;
  end loop;

  return jsonb_build_object(
    'order_id', _order_id,
    'created', v_created,
    'blocked', v_blocked,
    'already_enqueued', v_created = 0 and v_blocked = 0
  );
end;
$$;

create or replace function public.claim_order_delivery(_delivery_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_delivery public.order_deliveries%rowtype;
  v_admin boolean;
  v_service boolean := coalesce(auth.role(), '') = 'service_role';
  v_action text;
begin
  if v_actor is null and not v_service then raise exception 'not_authenticated'; end if;
  v_admin := v_service or public.has_role(v_actor, 'admin'::public.app_role);

  select d.* into v_delivery
  from public.order_deliveries d
  join public.orders o on o.id = d.order_id
  where d.id = _delivery_id
    and (v_service or o.user_id = v_actor or v_admin)
    and (
      (d.status in ('pending', 'failed_retryable') and d.next_attempt_at <= now())
      or (d.status = 'blocked' and d.last_error_code in ('auto_purchase_disabled', 'provider_not_configured') and d.next_attempt_at <= now())
      or (d.status in ('processing', 'submitted') and coalesce(d.lease_until, to_timestamp(0)) < now())
    )
  for update of d;

  if not found then return null; end if;
  if v_delivery.provider = 'unmapped' then return null; end if;
  v_action := case when v_delivery.status in ('submitted', 'processing') then 'status' else 'create' end;

  update public.order_deliveries
  set status = 'processing',
      attempt_count = attempt_count + 1,
      lease_until = now() + interval '2 minutes',
      updated_at = now()
  where id = v_delivery.id;

  select * into v_delivery from public.order_deliveries where id = _delivery_id;
  return to_jsonb(v_delivery) || jsonb_build_object('claim_action', v_action);
end;
$$;

create or replace function public.finish_order_delivery(
  _delivery_id uuid,
  _status text,
  _provider_order_id text default null,
  _provider_reference text default null,
  _provider_status text default null,
  _request_id text default null,
  _error_code text default null,
  _error_message text default null,
  _response jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid := auth.uid();
  v_delivery public.order_deliveries%rowtype;
  v_admin boolean;
  v_service boolean := coalesce(auth.role(), '') = 'service_role';
  v_next timestamptz;
  v_order_id uuid;
begin
  if v_actor is null and not v_service then raise exception 'not_authenticated'; end if;
  if _status not in ('submitted', 'completed', 'failed_retryable', 'failed_terminal', 'blocked') then
    raise exception 'invalid_delivery_status';
  end if;
  v_admin := v_service or public.has_role(v_actor, 'admin'::public.app_role);

  select d.* into v_delivery
  from public.order_deliveries d
  join public.orders o on o.id = d.order_id
  where d.id = _delivery_id and (v_service or o.user_id = v_actor or v_admin)
  for update of d;
  if not found then raise exception 'delivery_not_found'; end if;
  if v_delivery.status not in ('processing', 'submitted') then
    if v_delivery.status = _status then return to_jsonb(v_delivery); end if;
    raise exception 'delivery_transition_not_allowed';
  end if;

  v_next := case when _status = 'failed_retryable' then now() + interval '1 minute' else null end;
  update public.order_deliveries
  set status = _status,
      lease_until = case when _status in ('submitted', 'failed_retryable') then v_next else null end,
      next_attempt_at = coalesce(v_next, next_attempt_at),
      provider_order_id = coalesce(nullif(_provider_order_id, ''), provider_order_id),
      provider_reference = coalesce(nullif(_provider_reference, ''), provider_reference),
      provider_status = coalesce(nullif(_provider_status, ''), provider_status),
      last_request_id = coalesce(nullif(_request_id, ''), last_request_id),
      last_error_code = nullif(_error_code, ''),
      last_error_message = nullif(_error_message, ''),
      response_snapshot = case when _response is null then response_snapshot else _response end,
      completed_at = case when _status = 'completed' then now() else completed_at end,
      updated_at = now()
  where id = _delivery_id
  returning * into v_delivery;

  v_order_id := v_delivery.order_id;
  if _status = 'completed'
     and not exists (select 1 from public.order_deliveries where order_id = v_order_id and status <> 'completed')
     and exists (select 1 from public.order_deliveries where order_id = v_order_id)
  then
    update public.orders set status = 'Completado' where id = v_order_id and status = 'Pago confirmado';
    insert into public.order_events(order_id, actor_id, previous_status, status, reason)
    select v_order_id, v_actor, 'Pago confirmado', 'Completado', 'Entrega automática completada por proveedores'
    where exists (select 1 from public.orders where id = v_order_id and status = 'Completado');
  end if;

  return to_jsonb(v_delivery);
end;
$$;

revoke all on function public.enqueue_order_deliveries(uuid) from public, anon;
revoke all on function public.claim_order_delivery(uuid) from public, anon, authenticated;
revoke all on function public.finish_order_delivery(uuid,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.enqueue_order_deliveries(uuid) to authenticated;
grant execute on function public.claim_order_delivery(uuid) to service_role;
grant execute on function public.finish_order_delivery(uuid,text,text,text,text,text,text,text,jsonb) to service_role;


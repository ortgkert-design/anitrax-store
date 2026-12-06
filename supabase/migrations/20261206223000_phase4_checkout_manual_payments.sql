-- ANITRAX phase 4: secure checkout and manual payment review.
-- This phase does not implement POINTS, WALLET, providers or PAY.

create or replace function public.checkout_wallet(
  _currency text,
  _ld text,
  _method text,
  _points integer default 0,
  _use_real boolean default false,
  _use_promo boolean default false,
  _key text default null,
  _referral_code text default null,
  _use_referral boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_key text := nullif(btrim(coalesce(_key, '')), '');
  v_existing public.orders%rowtype;
  v_method public.payment_methods%rowtype;
  v_order public.orders%rowtype;
  v_item record;
  v_total numeric(12,2) := 0;
  v_snapshot jsonb := '{}'::jsonb;
  v_items jsonb := '[]'::jsonb;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if v_key is null or length(v_key) < 8 or length(v_key) > 100 then raise exception 'invalid_checkout_key'; end if;
  if nullif(btrim(coalesce(_currency, '')), '') is null then raise exception 'invalid_currency'; end if;
  if nullif(btrim(coalesce(_ld, '')), '') is null then raise exception 'missing_free_fire_id'; end if;
  if coalesce(_points, 0) <> 0 or coalesce(_use_real, false) or coalesce(_use_promo, false) then
    raise exception 'wallet_and_points_are_not_available_in_phase_4';
  end if;
  if coalesce(_use_referral, false) and nullif(btrim(coalesce(_referral_code, '')), '') is null then
    raise exception 'invalid_referral_code';
  end if;

  select * into v_existing
  from public.orders o
  join public.commerce_checkout_keys k on k.order_id = o.id
  where k.user_id = v_user and k.checkout_key = v_key
  limit 1;
  if found then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'status', v_existing.status, 'reused', true);
  end if;

  select * into v_method
  from public.payment_methods
  where (id::text = _method or slug = _method)
    and active and archived_at is null
  limit 1;
  if not found then raise exception 'payment_method_unavailable'; end if;

  for v_item in
    select c.product_id, c.quantity, p.name, p.price_mxn, p.price_usd, p.active, p.available
    from public.cart_items c
    join public.products p on p.id = c.product_id
    where c.user_id = v_user
    order by c.id
    for update of c
  loop
    if not v_item.active or not v_item.available then raise exception 'product_unavailable'; end if;
    if upper(_currency) = 'USD' then
      if v_item.price_usd is null then raise exception 'product_currency_unavailable'; end if;
      v_total := v_total + (v_item.price_usd * v_item.quantity);
    else
      v_total := v_total + (v_item.price_mxn * v_item.quantity);
    end if;
    v_items := v_items || jsonb_build_array(jsonb_build_object('product_id', v_item.product_id, 'name', v_item.name, 'quantity', v_item.quantity, 'unit_price', case when upper(_currency) = 'USD' then v_item.price_usd else v_item.price_mxn end));
  end loop;

  if v_total <= 0 then raise exception 'empty_cart'; end if;

  insert into public.orders (user_id, free_fire_id, currency, total, total_mxn_snapshot, payment_method, payment_method_id, payment_method_snapshot, payment_instructions, payment_reference, pending_total, pending_total_mxn, referral_code, referral_applied, status)
  values (v_user, btrim(_ld), upper(_currency), v_total, case when upper(_currency) = 'MXN' then v_total else null end, v_method.name, v_method.id, to_jsonb(v_method), v_method.instructions, '', v_total, case when upper(_currency) = 'MXN' then v_total else null end, nullif(btrim(coalesce(_referral_code, '')), ''), false, 'Pendiente de pago')
  returning * into v_order;

  for v_item in
    select c.product_id, c.quantity, p.name, p.price_mxn, p.price_usd
    from public.cart_items c join public.products p on p.id = c.product_id
    where c.user_id = v_user
    order by c.id
  loop
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, unit_price_mxn_snapshot)
    values (v_order.id, v_item.product_id, v_item.name, v_item.quantity, case when upper(_currency) = 'USD' then v_item.price_usd else v_item.price_mxn end, v_item.price_mxn);
  end loop;

  insert into public.commerce_checkout_keys (checkout_key, user_id, order_id, identity_hash, request_hash, request_snapshot)
  values (v_key, v_user, v_order.id, md5(v_user::text || ':' || btrim(_ld)), md5(coalesce(_currency,'') || ':' || coalesce(_method,'') || ':' || v_total::text), jsonb_build_object('currency', upper(_currency), 'ld', btrim(_ld), 'method', v_method.slug, 'total', v_total));

  insert into public.order_events (order_id, actor_id, previous_status, status, reason)
  values (v_order.id, v_user, null, 'Pendiente de pago', 'Pedido creado mediante checkout');

  delete from public.cart_items where user_id = v_user;
  return jsonb_build_object('order_id', v_order.id, 'order_number', v_order.order_number, 'status', v_order.status, 'total', v_order.total, 'currency', v_order.currency, 'reused', false);
exception when unique_violation then
  select o.* into v_existing
  from public.orders o join public.commerce_checkout_keys k on k.order_id = o.id
  where k.user_id = v_user and k.checkout_key = v_key limit 1;
  if v_existing.id is not null then
    return jsonb_build_object('order_id', v_existing.id, 'order_number', v_existing.order_number, 'status', v_existing.status, 'reused', true);
  end if;
  raise;
end;
$$;

create or replace function public.report_payment(_order_id uuid, _reference text, _receipt text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_order public.orders%rowtype;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if nullif(btrim(coalesce(_reference, '')), '') is null or nullif(btrim(coalesce(_receipt, '')), '') is null then raise exception 'payment_evidence_required'; end if;
  select * into v_order from public.orders where id = _order_id and user_id = v_user for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_order.status not in ('Pendiente de pago', 'Cancelado') then raise exception 'order_not_reportable'; end if;
  update public.orders set payment_reference = btrim(_reference), receipt_path = btrim(_receipt), payment_rejection = '', status = 'Pago en revisión' where id = _order_id;
  insert into public.order_payment_attempts (order_id, actor_id, attempt_kind, outcome, reference, receipt_storage_path)
  values (_order_id, v_user, 'manual_receipt', 'submitted', btrim(_reference), btrim(_receipt));
  insert into public.order_events (order_id, actor_id, previous_status, status, reason)
  values (_order_id, v_user, v_order.status, 'Pago en revisión', 'Comprobante enviado por el cliente');
  return true;
end;
$$;

create or replace function public.set_order_status(_order_id uuid, _status public.order_status)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := auth.uid(); v_old public.order_status;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then raise exception 'admin_required'; end if;
  if _status is null then raise exception 'invalid_status'; end if;
  select status into v_old from public.orders where id = _order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if v_old = _status then return true; end if;
  update public.orders set status = _status, payment_rejection = case when _status <> 'Pago en revisión' then payment_rejection else '' end where id = _order_id;
  insert into public.order_events (order_id, actor_id, previous_status, status, reason) values (_order_id, v_actor, v_old, _status, 'Cambio administrativo de estado');
  return true;
end;
$$;

create or replace function public.reject_payment(_order_id uuid, _reason text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_actor uuid := auth.uid(); v_old public.order_status;
begin
  if v_actor is null or not public.has_role(v_actor, 'admin'::public.app_role) then raise exception 'admin_required'; end if;
  if nullif(btrim(coalesce(_reason, '')), '') is null then raise exception 'rejection_reason_required'; end if;
  select status into v_old from public.orders where id = _order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  update public.orders set payment_rejection = left(btrim(_reason), 500), status = 'Pendiente de pago' where id = _order_id;
  insert into public.order_payment_attempts (order_id, actor_id, attempt_kind, outcome, rejection_reason) values (_order_id, v_actor, 'manual_receipt', 'rejected', left(btrim(_reason), 500));
  insert into public.order_events (order_id, actor_id, previous_status, status, reason) values (_order_id, v_actor, v_old, 'Pendiente de pago', left(btrim(_reason), 500));
  return true;
end;
$$;

revoke all on function public.checkout_wallet(text,text,text,integer,boolean,boolean,text,text,boolean) from public, anon;
revoke all on function public.report_payment(uuid,text,text) from public, anon;
revoke all on function public.set_order_status(uuid,public.order_status) from public, anon;
revoke all on function public.reject_payment(uuid,text) from public, anon;
grant execute on function public.checkout_wallet(text,text,text,integer,boolean,boolean,text,text,boolean) to authenticated;
grant execute on function public.report_payment(uuid,text,text) to authenticated;
grant execute on function public.set_order_status(uuid,public.order_status) to authenticated;
grant execute on function public.reject_payment(uuid,text) to authenticated;

notify pgrst, 'reload schema';

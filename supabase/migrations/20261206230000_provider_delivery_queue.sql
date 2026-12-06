-- ANITRAX provider delivery queue.
-- External provider calls are server-only and are never made by these SQL functions.
-- Payment status remains separate from delivery status.

create table if not exists public.provider_product_mappings (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  provider text not null check (provider in ('hexz', 'central_one')),
  external_product_id text not null,
  external_sku text,
  active boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, provider),
  unique (provider, external_product_id)
);

create table if not exists public.order_deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  provider text not null check (provider in ('hexz', 'central_one', 'unmapped')),
  provider_product_id text,
  player_id text not null,
  quantity integer not null check (quantity > 0 and quantity <= 100),
  idempotency_key text not null unique,
  status text not null default 'pending' check (status in ('pending', 'processing', 'submitted', 'completed', 'failed_retryable', 'failed_terminal', 'blocked')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  provider_order_id text,
  provider_reference text,
  provider_status text,
  last_error_code text,
  last_error_message text,
  last_request_id text,
  response_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (order_item_id, provider)
);

create index if not exists provider_product_mappings_product_idx
  on public.provider_product_mappings(product_id, provider, active);
create index if not exists order_deliveries_order_idx
  on public.order_deliveries(order_id, created_at);
create index if not exists order_deliveries_ready_idx
  on public.order_deliveries(status, next_attempt_at, lease_until);

alter table public.provider_product_mappings enable row level security;
alter table public.order_deliveries enable row level security;
revoke all on public.provider_product_mappings, public.order_deliveries from anon, authenticated;
grant select on public.order_deliveries to authenticated;
grant select, insert, update, delete on public.provider_product_mappings to authenticated;

drop policy if exists provider_product_mappings_admin_all on public.provider_product_mappings;
create policy provider_product_mappings_admin_all on public.provider_product_mappings
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists order_deliveries_owner_read on public.order_deliveries;
create policy order_deliveries_owner_read on public.order_deliveries
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::public.app_role))
    )
  );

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

-- Enqueue paid orders after their order items exist and after manual confirmation.
create or replace function public.provider_delivery_on_order_item()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if exists (select 1 from public.orders where id = new.order_id and status = 'Pago confirmado') then
    perform public.enqueue_order_deliveries(new.order_id);
  end if;
  return new;
end;
$$;

drop trigger if exists provider_delivery_order_item_trigger on public.order_items;
create trigger provider_delivery_order_item_trigger after insert on public.order_items for each row execute function public.provider_delivery_on_order_item();

create or replace function public.provider_delivery_on_order_status()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.status = 'Pago confirmado' and old.status is distinct from new.status then
    perform public.enqueue_order_deliveries(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists provider_delivery_order_status_trigger on public.orders;
create trigger provider_delivery_order_status_trigger after update of status on public.orders for each row execute function public.provider_delivery_on_order_status();

revoke all on function public.provider_delivery_on_order_item() from public, anon;
revoke all on function public.provider_delivery_on_order_status() from public, anon;
notify pgrst, 'reload schema';

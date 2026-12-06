-- Fulfillment interno de ofertas Evo Max mediante paquetes confirmados de Central One.
-- No ejecuta pedidos: solo ajusta mappings y la cola server-side.

alter table public.provider_product_mappings
  drop constraint if exists provider_product_mappings_product_id_provider_key,
  drop constraint if exists provider_product_mappings_provider_external_product_id_key;

alter table public.order_deliveries
  drop constraint if exists order_deliveries_order_item_id_provider_key;

-- Permite que una oferta Evo Max tenga una entrega por cada SKU interno de paquete.
create unique index if not exists order_deliveries_item_provider_product_uidx
  on public.order_deliveries(order_item_id, provider, provider_product_id);

-- Los mismos SKUs confirmados pueden reutilizarse en cada oferta Evo Max.
with confirmed_packages(package_size, external_product_id, provider_cost_usd) as (
  values
    (10,  'cfc76430-4c67-4f86-bd69-ddb53d66bacc', 0.2409::numeric),
    (50,  '604756d3-1c14-430e-b23f-48149715b995', 1.2047::numeric),
    (100, '4a403d1e-b924-4ff1-8ef8-28ba8cbda834', 2.4096::numeric),
    (500, '4fb2dbc5-1754-458c-bccd-2cac8a909c40', 12.0478::numeric)
)
insert into public.provider_product_mappings (
  product_id, provider, external_product_id, external_sku, active, metadata
)
select
  p.id,
  'central_one',
  cp.external_product_id,
  'evo-fragments-' || cp.package_size,
  true,
  jsonb_build_object(
    'kind', 'evo_fragment_package',
    'package_size', cp.package_size,
    'provider_cost_usd', cp.provider_cost_usd,
    'region', 'free-fire-latam'
  )
from public.products p
cross join confirmed_packages cp
where p.is_evo_max = true
  and not exists (
    select 1
    from public.provider_product_mappings existing
    where existing.product_id = p.id
      and existing.provider = 'central_one'
      and existing.external_product_id = cp.external_product_id
  );

update public.provider_product_mappings ppm
set external_sku = 'evo-fragments-' || (ppm.metadata ->> 'package_size'),
    active = true,
    metadata = ppm.metadata || jsonb_build_object('region', 'free-fire-latam'),
    updated_at = now()
where ppm.provider = 'central_one'
  and ppm.metadata ->> 'kind' = 'evo_fragment_package';

-- Reemplaza el encolado base: una oferta visible genera el desglose interno
-- 500/100/50/10 sin exponer esos paquetes al cliente.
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
  v_is_evo boolean;
  v_required integer;
  v_remaining integer;
  v_package_size integer;
  v_package_quantity integer;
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
    select oi.id, oi.product_id, oi.product_name, oi.quantity,
           coalesce(p.is_evo_max, false) as is_evo_max,
           p.evo_fragments_required
    from public.order_items oi
    left join public.products p on p.id = oi.product_id
    where oi.order_id = _order_id
    order by oi.id
  loop
    v_mapping_count := 0;
    v_item_provider := false;
    v_is_evo := v_item.is_evo_max and v_item.evo_fragments_required is not null;

    if v_is_evo then
      if v_item.quantity <> 1 then
        v_idempotency := 'anitrax-evo-invalid-' || v_item.id::text;
        insert into public.order_deliveries (
          order_id, order_item_id, provider, provider_product_id, player_id,
          quantity, idempotency_key, status, last_error_code, last_error_message
        ) values (
          _order_id, v_item.id, 'unmapped', null, v_order.free_fire_id, 1,
          v_idempotency, 'blocked', 'unsupported_quantity',
          'Una oferta Evo Max solo puede entregarse una vez por línea.'
        ) on conflict (idempotency_key) do nothing;
        if found then v_blocked := v_blocked + 1; end if;
        continue;
      end if;

      v_remaining := v_item.evo_fragments_required;
      for v_mapping in
        select ppm.provider, ppm.external_product_id,
               (ppm.metadata ->> 'package_size')::integer as package_size
        from public.provider_product_mappings ppm
        where ppm.product_id = v_item.product_id
          and ppm.provider = 'central_one'
          and ppm.active
          and ppm.metadata ->> 'kind' = 'evo_fragment_package'
        order by (ppm.metadata ->> 'package_size')::integer desc
      loop
        v_package_size := v_mapping.package_size;
        if v_package_size is null or v_package_size <= 0 then continue; end if;
        v_package_quantity := floor(v_remaining::numeric / v_package_size);
        if v_package_quantity <= 0 then continue; end if;
        v_remaining := v_remaining - (v_package_quantity * v_package_size);
        v_mapping_count := v_mapping_count + 1;
        v_item_provider := true;
        v_idempotency := 'anitrax-central_one-' || v_item.id::text || '-' || v_mapping.external_product_id;

        insert into public.order_deliveries (
          order_id, order_item_id, provider, provider_product_id, player_id,
          quantity, idempotency_key, status, last_error_code, last_error_message
        ) values (
          _order_id, v_item.id, 'central_one', v_mapping.external_product_id, v_order.free_fire_id,
          v_package_quantity, v_idempotency, 'pending', null, null
        ) on conflict (idempotency_key) do nothing;
        if found then v_created := v_created + 1; end if;
      end loop;

      if v_remaining > 0 or not v_item_provider then
        v_idempotency := 'anitrax-evo-unmapped-' || v_item.id::text;
        insert into public.order_deliveries (
          order_id, order_item_id, provider, provider_product_id, player_id,
          quantity, idempotency_key, status, last_error_code, last_error_message
        ) values (
          _order_id, v_item.id, 'unmapped', null, v_order.free_fire_id, 1,
          v_idempotency, 'blocked', 'missing_provider_mapping',
          'Faltan mappings confirmados de paquetes Evo Max para completar la entrega.'
        ) on conflict (idempotency_key) do nothing;
        if found then v_blocked := v_blocked + 1; end if;
      end if;
      continue;
    end if;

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
      ) on conflict (idempotency_key) do nothing;

      if found then v_created := v_created + 1; end if;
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
      ) on conflict (idempotency_key) do nothing;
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

revoke all on function public.enqueue_order_deliveries(uuid) from public, anon;
grant execute on function public.enqueue_order_deliveries(uuid) to authenticated;

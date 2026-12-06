-- ANITRAX phase 3: cart, orders, order items, events and checkout idempotency.
-- Payment processing and financial modules remain out of scope.

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  instructions text not null default '',
  receiving_details text not null default '',
  message text not null default '',
  scope text not null default 'store',
  supported_currencies text[] not null default array['MXN']::text[],
  sort_order integer not null default 0,
  active boolean not null default false,
  archived_at timestamptz
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null default 1 check (quantity > 0 and quantity <= 100),
  unique (user_id, product_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  free_fire_id text not null default '',
  currency text not null default 'MXN',
  total numeric(12,2) not null check (total >= 0),
  total_mxn_snapshot numeric(12,2) check (total_mxn_snapshot is null or total_mxn_snapshot >= 0),
  exchange_rate numeric(12,4) check (exchange_rate is null or exchange_rate > 0),
  payment_method text not null default 'Confirmación manual',
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  payment_method_snapshot jsonb,
  payment_instructions text not null default '',
  payment_reference text not null default '',
  receipt_path text not null default '',
  payment_rejection text not null default '',
  external_payment_status text,
  pending_total numeric(12,2) check (pending_total is null or pending_total >= 0),
  pending_total_mxn numeric(12,2) check (pending_total_mxn is null or pending_total_mxn >= 0),
  points_redeemed integer not null default 0 check (points_redeemed >= 0),
  points_discount_currency numeric(12,2) not null default 0 check (points_discount_currency >= 0),
  points_discount_mxn numeric(12,2) not null default 0 check (points_discount_mxn >= 0),
  points_snapshot jsonb not null default '{}'::jsonb,
  wallet_recharged numeric(12,2) not null default 0 check (wallet_recharged >= 0),
  wallet_promotional numeric(12,2) not null default 0 check (wallet_promotional >= 0),
  referral_code text,
  referral_applied boolean not null default false,
  referral_points integer not null default 0 check (referral_points >= 0),
  status public.order_status not null default 'Pendiente de pago',
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  unit_price_mxn_snapshot numeric(12,2) check (unit_price_mxn_snapshot is null or unit_price_mxn_snapshot >= 0)
);

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  previous_status public.order_status,
  status public.order_status not null,
  reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  attempt_kind text not null,
  outcome text not null,
  reference text,
  receipt_storage_path text,
  evidence_hash text,
  rejection_reason text,
  related_attempt_id uuid references public.order_payment_attempts(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.commerce_checkout_keys (
  checkout_key text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  identity_hash text not null,
  request_hash text not null,
  request_snapshot jsonb not null,
  request_version integer not null default 1,
  created_at timestamptz not null default now(),
  primary key (user_id, checkout_key)
);

create index if not exists cart_items_user_idx on public.cart_items(user_id);
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists order_events_order_created_idx on public.order_events(order_id, created_at desc);
create index if not exists order_payment_attempts_order_created_idx on public.order_payment_attempts(order_id, created_at desc);

alter table public.payment_methods enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.order_payment_attempts enable row level security;
alter table public.commerce_checkout_keys enable row level security;

revoke all on public.payment_methods, public.cart_items, public.orders, public.order_items, public.order_events, public.order_payment_attempts, public.commerce_checkout_keys from anon, authenticated;
grant select on public.payment_methods to anon, authenticated;
grant select, insert, update, delete on public.cart_items to authenticated;
grant select on public.orders, public.order_items, public.order_events, public.order_payment_attempts to authenticated;

drop policy if exists payment_methods_public_read on public.payment_methods;
create policy payment_methods_public_read on public.payment_methods for select to anon, authenticated using (active and archived_at is null);
drop policy if exists payment_methods_admin_all on public.payment_methods;
create policy payment_methods_admin_all on public.payment_methods for all to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role)) with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists cart_items_owner_all on public.cart_items;
create policy cart_items_owner_all on public.cart_items for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id and exists (select 1 from public.products p where p.id = product_id and p.active and p.available));

drop policy if exists orders_owner_read on public.orders;
create policy orders_owner_read on public.orders for select to authenticated using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::public.app_role));
drop policy if exists order_items_owner_read on public.order_items;
create policy order_items_owner_read on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::public.app_role))));
drop policy if exists order_events_owner_read on public.order_events;
create policy order_events_owner_read on public.order_events for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::public.app_role))));
drop policy if exists order_payment_attempts_owner_read on public.order_payment_attempts;
create policy order_payment_attempts_owner_read on public.order_payment_attempts for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id and (o.user_id = auth.uid() or public.has_role(auth.uid(), 'admin'::public.app_role))));
drop policy if exists checkout_keys_owner_read on public.commerce_checkout_keys;
create policy checkout_keys_owner_read on public.commerce_checkout_keys for select to authenticated using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::public.app_role));

create or replace function public.bestselling_products()
returns table(product_id uuid, units bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select oi.product_id, sum(oi.quantity)::bigint as units
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.status = 'Completado'
  group by oi.product_id
  order by units desc
  limit 20;
$$;

revoke all on function public.bestselling_products() from public;
grant execute on function public.bestselling_products() to anon, authenticated;

notify pgrst, 'reload schema';

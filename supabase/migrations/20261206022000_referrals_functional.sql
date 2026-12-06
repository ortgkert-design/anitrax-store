-- Functional referral and POINTS foundation for the new ANITRAX Supabase project.
alter table public.finance_customers
  add column if not exists customer_code text,
  add column if not exists referral_code text,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists finance_customers_referral_code_uq
  on public.finance_customers (upper(referral_code))
  where referral_code is not null and btrim(referral_code) <> '';

create table if not exists public.finance_referrals (
  id uuid primary key default gen_random_uuid(),
  inviter_customer_id uuid not null references public.finance_customers(id) on delete restrict,
  invited_customer_id uuid not null references public.finance_customers(id) on delete restrict,
  customer_id uuid not null references public.finance_customers(id) on delete restrict,
  referral_code text not null,
  status text not null default 'pending' check (status in ('pending','qualified','rewarded','cancelled','rejected')),
  reward_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (invited_customer_id),
  check (inviter_customer_id <> invited_customer_id)
);

create table if not exists public.finance_points_movements (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete restrict,
  points_delta integer not null check (points_delta <> 0),
  operation_type text not null,
  reason text not null,
  order_id uuid references public.orders(id) on delete set null,
  idempotency_key text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (customer_id, idempotency_key)
);

insert into public.finance_modules (code, name, enabled, config)
values ('points', 'ANITRAX POINTS', true, '{"purchase_mxn":10,"purchase_points":1,"redemption_points":100,"redemption_mxn":1,"redemption_min_mxn":10,"max_discount_percent":30,"referrer_points":50,"new_customer_points":25,"referral_min_mxn":100,"referrals_enabled":true,"expiry_days":null,"usd_rate":20}'::jsonb)
on conflict (code) do nothing;

alter table public.finance_referrals enable row level security;
alter table public.finance_points_movements enable row level security;
drop policy if exists finance_referrals_read on public.finance_referrals;
create policy finance_referrals_read on public.finance_referrals for select to authenticated using (
  exists (select 1 from public.finance_customers c where c.id = inviter_customer_id and c.profile_id = (select auth.uid()))
  or exists (select 1 from public.finance_customers c where c.id = invited_customer_id and c.profile_id = (select auth.uid()))
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);
drop policy if exists finance_points_movements_read on public.finance_points_movements;
create policy finance_points_movements_read on public.finance_points_movements for select to authenticated using (
  exists (select 1 from public.finance_customers c where c.id = customer_id and c.profile_id = (select auth.uid()))
  or public.has_role((select auth.uid()), 'admin'::public.app_role)
);

create or replace function public.points_config() returns jsonb language sql stable security definer set search_path=public as $$
  select coalesce((select config from public.finance_modules where code='points' limit 1), '{}'::jsonb)
$$;
create or replace function public.points_balance(_customer uuid) returns integer language sql stable security definer set search_path=public as $$
  select coalesce(sum(points_delta) filter (where expires_at is null or expires_at > now()),0)::integer from public.finance_points_movements where customer_id=_customer
$$;
create or replace function public.points_debt(_customer uuid) returns integer language sql stable security definer set search_path=public as $$ select 0::integer $$;
create or replace function public.points_write(_actor uuid, _customer uuid, _delta integer, _type text, _reason text, _key text, _order uuid default null, _expires timestamptz default null, _meta jsonb default '{}'::jsonb) returns uuid language plpgsql security definer set search_path=public as $$
declare mid uuid; begin
  if _delta=0 then return null; end if;
  insert into public.finance_points_movements(customer_id,points_delta,operation_type,reason,order_id,idempotency_key,expires_at)
  values(_customer,_delta,_type,_reason,_order,_key,_expires) on conflict (customer_id,idempotency_key) do nothing returning id into mid;
  return mid;
end $$;


alter table public.orders add column if not exists referral_code text, add column if not exists referral_applied boolean not null default false, add column if not exists referral_points integer not null default 0;

alter table public.orders
  add column if not exists referral_code text,
  add column if not exists referral_applied boolean not null default false,
  add column if not exists referral_points integer not null default 0;

create index if not exists orders_referral_applied_idx
  on public.orders(user_id, referral_applied, status);

create or replace function public.finance_ensure_customer(_profile uuid default auth.uid())
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid;
  v_username text;
  v_customer_code text;
  v_base text;
  v_candidate text;
  v_attempt integer := 0;
begin
  select nullif(btrim(username), ''), nullif(btrim(customer_code), '')
    into v_username, v_customer_code
  from public.profiles
  where id = _profile;

  if _profile is null then
    raise exception 'Perfil requerido' using errcode = '22023';
  end if;

  v_base := upper(regexp_replace(translate(coalesce(nullif(v_username, ''), 'USER'), 'ϕΦ', 'fF'), '[^A-Za-z0-9]', '', 'g'));
  v_base := left(coalesce(nullif(v_base, ''), 'USER'), 18);

  select id into cid from public.finance_customers where profile_id = _profile;
  if cid is null then
    loop
      v_candidate := v_base || lpad((floor(random() * 1000000))::integer::text, 6, '0');
      exit when not exists (select 1 from public.finance_customers where upper(referral_code) = upper(v_candidate));
      v_attempt := v_attempt + 1;
      if v_attempt > 20 then raise exception 'No se pudo generar un código único'; end if;
    end loop;
    insert into public.finance_customers(profile_id, customer_code, referral_code, status)
    values (_profile, coalesce(v_customer_code, 'ANX-' || upper(substr(replace(_profile::text, '-', ''), 1, 8))), v_candidate, 'active')
    returning id into cid;
  else
    update public.finance_customers
      set customer_code = coalesce(nullif(customer_code, ''), v_customer_code),
          referral_code = coalesce(nullif(referral_code, ''), v_base || lpad((floor(random() * 1000000))::integer::text, 6, '0')),
          updated_at = now()
    where id = cid;
  end if;

  return cid;
end;
$$;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer uuid;
  v_code text;
  v_inviter uuid;
begin
  insert into public.profiles (id, username, email, full_name, phone, free_fire_id, customer_code)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'free_fire_id', ''),
    ''
  )
  on conflict (id) do nothing;

  v_customer := public.finance_ensure_customer(new.id);
  v_code := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')), '');

  if v_code is not null then
    select c.id
      into v_inviter
    from public.finance_customers c
    left join public.profiles p on p.id = c.profile_id
    where c.id <> v_customer
      and upper(coalesce(nullif(c.referral_code, ''), p.username)) = upper(v_code)
    order by c.created_at
    limit 1;

    if v_inviter is not null then
      insert into public.finance_referrals(
        inviter_customer_id,
        invited_customer_id,
        referral_code,
        customer_id,
        status,
        reward_snapshot
      )
      values (
        v_inviter,
        v_customer,
        v_code,
        v_customer,
        'pending',
        coalesce((select config from public.finance_modules where code = 'points'), '{}'::jsonb)
      )
      on conflict (invited_customer_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.points_register_referral(_code text, _profile uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  inv uuid;
  newc uuid;
begin
  if auth.uid() <> _profile then
    raise exception 'Solo se puede registrar el propio perfil' using errcode = '42501';
  end if;

  newc := public.finance_ensure_customer(_profile);

  select c.id
    into inv
  from public.finance_customers c
  left join public.profiles p on p.id = c.profile_id
  where upper(coalesce(nullif(c.referral_code, ''), p.username)) = upper(btrim(_code))
    and c.id <> newc
  order by c.created_at
  limit 1;

  if inv is null then
    raise exception 'Referido no válido' using errcode = '22023';
  end if;

  insert into public.finance_referrals(
    inviter_customer_id,
    invited_customer_id,
    referral_code,
    customer_id,
    status,
    reward_snapshot
  )
  values (
    inv,
    newc,
    btrim(_code),
    newc,
    'pending',
    coalesce((select config from public.finance_modules where code = 'points'), '{}'::jsonb)
  )
  on conflict (invited_customer_id) do nothing;
end;
$$;

create or replace function public.points_overview()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c uuid;
  v_code text;
begin
  c := public.finance_ensure_customer(auth.uid());
  select coalesce(nullif(fc.referral_code, ''), p.username)
    into v_code
  from public.finance_customers fc
  join public.profiles p on p.id = fc.profile_id
  where fc.id = c;

  return jsonb_build_object(
    'customer_id', c,
    'referral_code', coalesce(v_code, ''),
    'balance', coalesce(public.points_balance(c), 0),
    'debt', coalesce(public.points_debt(c), 0),
    'earned', coalesce((select sum(points_delta) from public.finance_points_movements where customer_id = c and points_delta > 0), 0),
    'used', abs(coalesce((select sum(points_delta) from public.finance_points_movements where customer_id = c and points_delta < 0), 0)),
    'config', public.points_config(),
    'movements', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select * from public.finance_points_movements
        where customer_id = c
        order by created_at desc
        limit 100
      ) x
    ), '[]'::jsonb),
    'referrals', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (
        select
          fr.id,
          fr.status,
          fr.created_at,
          true as invited_by_me,
          fr.reward_snapshot,
          count(distinct o.id)::integer as used_count,
          coalesce(sum(pm.points_delta) filter (where pm.operation_type = 'referral_inviter' and pm.points_delta > 0), 0)::integer as points_generated
        from public.finance_referrals fr
        join public.finance_customers invited on invited.id = fr.invited_customer_id
        left join public.orders o on o.user_id = invited.profile_id
          and o.referral_applied
          and o.status = 'Completado'
        left join public.finance_points_movements pm on pm.order_id = o.id
          and pm.operation_type = 'referral_inviter'
          and pm.points_delta > 0
        where fr.inviter_customer_id = c
        group by fr.id, fr.status, fr.created_at, fr.reward_snapshot

        union all

        select
          fr.id,
          fr.status,
          fr.created_at,
          false as invited_by_me,
          fr.reward_snapshot,
          count(distinct o.id)::integer as used_count,
          0::integer as points_generated
        from public.finance_referrals fr
        left join public.orders o on o.user_id = auth.uid()
          and o.referral_applied
          and o.status = 'Completado'
        where fr.invited_customer_id = c
        group by fr.id, fr.status, fr.created_at, fr.reward_snapshot
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.points_process_order(_actor uuid, _order uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c uuid;
  inviter uuid;
  total_mxn numeric;
  pts integer;
  refpts integer;
  st public.order_status;
  applied boolean;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'Acceso administrativo requerido' using errcode = '42501';
  end if;

  select fc.id, o.total_mxn_snapshot, o.status, o.referral_applied
    into c, total_mxn, st, applied
  from public.orders o
  join public.finance_customers fc on fc.profile_id = o.user_id
  where o.id = _order
  for update of o;

  if c is null or st <> 'Completado' or total_mxn is null then
    return;
  end if;

  pts := floor(total_mxn / 10);
  if pts > 0 then
    perform public.points_write(
      _actor,
      c,
      pts,
      'purchase',
      'Recompensa por compra',
      'order:' || _order::text,
      _order,
      null,
      jsonb_build_object('gross_mxn', total_mxn)
    );
  end if;

  if applied then
    select fr.inviter_customer_id
      into inviter
    from public.finance_referrals fr
    where fr.invited_customer_id = c
      and fr.status <> 'cancelled'
    limit 1;

    refpts := coalesce((public.points_config() ->> 'referrer_points')::integer, 0);
    if inviter is not null and refpts > 0 then
      perform public.points_write(
        _actor,
        inviter,
        refpts,
        'referral_inviter',
        'Bono por compra de referido',
        'referral:order:' || _order::text,
        _order,
        null,
        jsonb_build_object('gross_mxn', total_mxn, 'invited_customer_id', c)
      );
      update public.orders
      set referral_points = refpts
      where id = _order;
      update public.finance_referrals
      set status = 'rewarded', completed_at = coalesce(completed_at, now())
      where invited_customer_id = c;
    end if;
  end if;
end;
$$;

create or replace function public.checkout_wallet(
  _currency text,
  _ld text,
  _method uuid,
  _points integer,
  _use_promo boolean,
  _use_real boolean,
  _key text,
  _referral_code text default null,
  _use_referral boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  ord uuid;
  c uuid;
begin
  ord := public.commerce_checkout(_currency, _ld, _method, _points, _use_promo, _use_real, _key);

  if _use_referral and nullif(btrim(_referral_code), '') is not null then
    c := public.finance_ensure_customer(auth.uid());
    if exists (
      select 1
      from public.finance_referrals fr
      where fr.invited_customer_id = c
        and fr.status <> 'cancelled'
        and upper(fr.referral_code) = upper(btrim(_referral_code))
    ) then
      update public.orders
      set referral_code = btrim(_referral_code), referral_applied = true
      where id = ord;
    end if;
  end if;

  return ord;
end;
$$;

create or replace function public.referral_checkout_status()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c uuid;
  v_code text;
  v_status text;
  v_uses integer;
  v_points integer;
begin
  c := public.finance_ensure_customer(auth.uid());
  select fr.referral_code, fr.status
    into v_code, v_status
  from public.finance_referrals fr
  where fr.invited_customer_id = c
    and fr.status <> 'cancelled'
  order by fr.created_at desc
  limit 1;

  select count(*)::integer, coalesce(sum(o.referral_points), 0)::integer
    into v_uses, v_points
  from public.orders o
  where o.user_id = auth.uid()
    and o.referral_applied
    and o.status = 'Completado';

  return jsonb_build_object(
    'available', v_code is not null,
    'code', v_code,
    'status', v_status,
    'uses', coalesce(v_uses, 0),
    'points_generated', coalesce(v_points, 0)
  );
end;
$$;

revoke all on function public.referral_checkout_status() from public;
grant execute on function public.referral_checkout_status() to authenticated;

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
  if _status = 'Completado' then perform public.points_process_order(v_actor, _order_id); end if;
  return true;
end;
$$;

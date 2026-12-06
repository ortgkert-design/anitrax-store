-- ANITRAX POINTS: referral identity, safe linking and automatic checkout.
-- Incremental migration: reuses finance_customers, finance_referrals and existing checkout.

alter table public.profiles
  add column if not exists avatar_url text;

grant select on public.profiles to authenticated;

create or replace function public.referral_code_preview(_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text := nullif(upper(btrim(coalesce(_code, ''))), '');
  v_customer public.finance_customers;
  v_profile public.profiles;
  v_me uuid := auth.uid();
  v_enabled boolean := coalesce((public.points_config() ->> 'referrals_enabled')::boolean, true);
begin
  if v_code is null or length(v_code) > 80 then
    return jsonb_build_object('valid', false, 'reason', 'empty_code');
  end if;

  select c.* into v_customer
  from public.finance_customers c
  where upper(c.referral_code) = v_code
  limit 1;

  if v_customer.id is not null then
    select p.* into v_profile from public.profiles p where p.id = v_customer.profile_id;
  end if;

  if v_customer.id is null then
    return jsonb_build_object('valid', false, 'reason', 'invalid_code');
  end if;
  if v_me is not null and v_customer.profile_id = v_me then
    return jsonb_build_object('valid', false, 'reason', 'own_code');
  end if;
  if not v_enabled then
    return jsonb_build_object('valid', false, 'reason', 'disabled');
  end if;

  return jsonb_build_object(
    'valid', true,
    'code', v_customer.referral_code,
    'owner', jsonb_build_object(
      'username', coalesce(nullif(v_profile.username, ''), 'Cliente ANITRAX'),
      'display_name', coalesce(nullif(v_profile.full_name, ''), nullif(v_profile.username, ''), 'Cliente ANITRAX'),
      'avatar_url', nullif(v_profile.avatar_url, '')
    )
  );
end;
$$;

revoke all on function public.referral_code_preview(text) from public;
grant execute on function public.referral_code_preview(text) to anon, authenticated;

create or replace function public.points_link_referral(_code text, _profile uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text := nullif(upper(btrim(coalesce(_code, ''))), '');
  v_customer uuid;
  v_inviter uuid;
  v_owner_profile uuid;
  v_snapshot jsonb := public.points_config();
begin
  if _profile is null then raise exception 'Perfil requerido' using errcode = '22023'; end if;

  select id into v_customer from public.finance_customers where profile_id = _profile;
  if v_customer is null then v_customer := public.finance_ensure_customer(_profile); end if;

  if v_code is null then
    update public.finance_referrals
      set status = 'cancelled', completed_at = null
    where invited_customer_id = v_customer and status <> 'cancelled';
    return jsonb_build_object('linked', false, 'code', null, 'owner', null);
  end if;

  select c.id, c.profile_id into v_inviter, v_owner_profile
  from public.finance_customers c
  where upper(c.referral_code) = v_code
    and c.id <> v_customer
  limit 1;

  if v_inviter is null then raise exception 'Referido no válido' using errcode = '22023'; end if;
  if coalesce((v_snapshot ->> 'referrals_enabled')::boolean, true) is false then
    raise exception 'Los referidos están desactivados' using errcode = '55000';
  end if;

  insert into public.finance_referrals(inviter_customer_id, invited_customer_id, customer_id, referral_code, status, reward_snapshot)
  values(v_inviter, v_customer, v_customer, v_code, 'pending', v_snapshot)
  on conflict (invited_customer_id) do update
    set inviter_customer_id = excluded.inviter_customer_id,
        customer_id = excluded.customer_id,
        referral_code = excluded.referral_code,
        status = 'pending',
        reward_snapshot = excluded.reward_snapshot,
        completed_at = null;

  return jsonb_build_object(
    'linked', true,
    'code', v_code,
    'owner', (
      select jsonb_build_object(
        'username', coalesce(nullif(p.username, ''), 'Cliente ANITRAX'),
        'display_name', coalesce(nullif(p.full_name, ''), nullif(p.username, ''), 'Cliente ANITRAX'),
        'avatar_url', nullif(p.avatar_url, '')
      ) from public.profiles p where p.id = v_owner_profile
    )
  );
end;
$$;

revoke all on function public.points_link_referral(text, uuid) from public;
grant execute on function public.points_link_referral(text, uuid) to service_role;

create or replace function public.points_set_referral(_code text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then raise exception 'No autenticado' using errcode = '42501'; end if;
  return public.points_link_referral(_code, auth.uid());
end;
$$;

revoke all on function public.points_set_referral(text) from public;
grant execute on function public.points_set_referral(text) to authenticated;

create or replace function public.points_register_referral(_code text, _profile uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and auth.uid() <> _profile then
    raise exception 'Solo se puede registrar el propio perfil' using errcode = '42501';
  end if;
  perform public.points_link_referral(_code, _profile);
end;
$$;

revoke all on function public.points_register_referral(text, uuid) from public;
grant execute on function public.points_register_referral(text, uuid) to authenticated, service_role;

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_customer uuid;
  v_code text;
begin
  insert into public.profiles (id, username, email, full_name, phone, free_fire_id, free_fire_region, free_fire_nickname, free_fire_verified_at, customer_code)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'free_fire_id', ''),
    coalesce(new.raw_user_meta_data ->> 'free_fire_region', ''),
    coalesce(new.raw_user_meta_data ->> 'free_fire_nickname', ''),
    nullif(new.raw_user_meta_data ->> 'free_fire_verified_at', '')::timestamptz,
    ''
  ) on conflict (id) do update set
    username = coalesce(nullif(public.profiles.username, ''), excluded.username),
    full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
    phone = coalesce(nullif(public.profiles.phone, ''), excluded.phone),
    free_fire_id = coalesce(nullif(public.profiles.free_fire_id, ''), excluded.free_fire_id),
    free_fire_region = coalesce(nullif(public.profiles.free_fire_region, ''), excluded.free_fire_region),
    free_fire_nickname = coalesce(nullif(public.profiles.free_fire_nickname, ''), excluded.free_fire_nickname),
    free_fire_verified_at = coalesce(public.profiles.free_fire_verified_at, excluded.free_fire_verified_at);

  v_customer := public.finance_ensure_customer(new.id);
  v_code := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')), '');
  if v_code is not null then
    begin
      perform public.points_link_referral(v_code, new.id);
    exception when others then
      -- Registration must not fail because an optional referral was stale or invalid.
      raise notice 'Referral link skipped for new user %: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end;
$$;

-- Replace the previous checkout definition with the same wallet settlement,
-- but resolve the currently linked code server-side and persist referral_applied.
create or replace function public.checkout_wallet(_currency text,_ld text,_method text,_points integer default 0,_use_real boolean default false,_use_promo boolean default false,_key text default null,_referral_code text default null,_use_referral boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid(); v_key text:=nullif(btrim(coalesce(_key,'')),''); v_existing public.orders; v_method public.payment_methods; v_order public.orders; v_item record; v_total numeric(12,2):=0; v_customer uuid; v_real numeric:=0; v_promo numeric:=0; v_use_real numeric:=0; v_use_promo numeric:=0; v_due numeric:=0; v_status public.order_status; v_payment text; v_referral_code text; v_referral_applied boolean:=false;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if v_key is null or length(v_key)<8 or length(v_key)>100 then raise exception 'invalid_checkout_key'; end if;
  if nullif(btrim(coalesce(_ld,'')),'') is null then raise exception 'missing_free_fire_id'; end if;
  if coalesce(_points,0)<>0 then raise exception 'points_are_not_available_in_phase_6'; end if;
  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if found then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;

  v_customer:=public.wallet_customer();
  if coalesce(_use_referral, false) then
    select fr.referral_code into v_referral_code
    from public.finance_referrals fr
    where fr.invited_customer_id=v_customer and fr.status <> 'cancelled'
    order by fr.created_at desc limit 1;
    if v_referral_code is null and nullif(btrim(coalesce(_referral_code,'')),'') is not null then
      raise exception 'invalid_referral_code';
    end if;
    if v_referral_code is not null and nullif(btrim(coalesce(_referral_code,'')),'') is not null and upper(v_referral_code) <> upper(btrim(_referral_code)) then
      raise exception 'referral_code_mismatch';
    end if;
    v_referral_applied:=v_referral_code is not null;
  end if;

  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd,p.active,p.available from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id for update of c loop
    if not v_item.active or not v_item.available then raise exception 'product_unavailable'; end if;
    if upper(_currency)='USD' then if v_item.price_usd is null then raise exception 'product_currency_unavailable'; end if; v_total:=v_total+(v_item.price_usd*v_item.quantity); else v_total:=v_total+(v_item.price_mxn*v_item.quantity); end if;
  end loop;
  if v_total<=0 then raise exception 'empty_cart'; end if;
  select coalesce(sum(balance),0) into v_real from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='recharged';
  select coalesce(sum(balance),0) into v_promo from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='promotional';
  if _use_real then v_use_real:=least(v_real,v_total); end if;
  if _use_promo then v_use_promo:=least(v_promo,greatest(v_total-v_use_real,0)); end if;
  v_due:=greatest(v_total-v_use_real-v_use_promo,0);
  if v_due>0 then
    select * into v_method from public.payment_methods where (id::text=_method or slug=_method) and active and archived_at is null limit 1;
    if not found then raise exception 'payment_method_unavailable'; end if;
    v_payment:=v_method.name;
  else v_payment:='ANITRAX Wallet'; end if;
  v_status:=case when v_due=0 then 'Pago confirmado' else 'Pendiente de pago' end;
  insert into public.orders(user_id,free_fire_id,currency,total,total_mxn_snapshot,payment_method,payment_method_id,payment_method_snapshot,payment_instructions,payment_reference,pending_total,pending_total_mxn,wallet_recharged,wallet_promotional,referral_code,referral_applied,status)
  values(v_user,btrim(_ld),upper(_currency),v_total,case when upper(_currency)='MXN' then v_total else null end,v_payment,case when v_due>0 then v_method.id else null end,case when v_due>0 then to_jsonb(v_method) else '{}'::jsonb end,case when v_due>0 then v_method.instructions else 'Pedido pagado con ANITRAX Wallet.' end,'',v_due,case when upper(_currency)='MXN' then v_due else null end,v_use_real,v_use_promo,v_referral_code,v_referral_applied,v_status) returning * into v_order;
  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id loop
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price,unit_price_mxn_snapshot) values(v_order.id,v_item.product_id,v_item.name,v_item.quantity,case when upper(_currency)='USD' then v_item.price_usd else v_item.price_mxn end,v_item.price_mxn);
  end loop;
  insert into public.commerce_checkout_keys(checkout_key,user_id,order_id,identity_hash,request_hash,request_snapshot) values(v_key,v_user,v_order.id,md5(v_user::text||':'||btrim(_ld)),md5(coalesce(_currency,'')||':'||coalesce(_method,'')||':'||v_total::text),jsonb_build_object('currency',upper(_currency),'ld',btrim(_ld),'method',v_payment,'total',v_total,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo,'referral_code',v_referral_code));
  insert into public.order_events(order_id,actor_id,previous_status,status,reason) values(v_order.id,v_user,null,v_status,case when v_due=0 then 'Pedido pagado íntegramente con ANITRAX Wallet' else 'Pedido creado mediante checkout' end);
  if v_use_real>0 or v_use_promo>0 then perform public.wallet_charge_order(v_customer,v_order.id,_currency,v_use_real,v_use_promo,v_key); end if;
  delete from public.cart_items where user_id=v_user;
  return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'status',v_order.status,'total',v_order.total,'currency',v_order.currency,'pending_total',v_due,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo,'referral_code',v_referral_code,'referral_applied',v_referral_applied,'reused',false);
exception when unique_violation then
  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if v_existing.id is not null then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;
  raise;
end;
$$;

revoke all on function public.checkout_wallet(text,text,text,integer,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.checkout_wallet(text,text,text,integer,boolean,boolean,text,text,boolean) to authenticated;

create or replace function public.points_process_order(_actor uuid, _order uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare
  c uuid; inviter uuid; total_mxn numeric; pts integer; refpts integer; newpts integer; min_mxn numeric; purchase_mxn numeric; purchase_points integer; st public.order_status; applied boolean; code text;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Acceso administrativo requerido' using errcode = '42501'; end if;
  select fc.id, o.total_mxn_snapshot, o.status, o.referral_applied, o.referral_code into c,total_mxn,st,applied,code
  from public.orders o join public.finance_customers fc on fc.profile_id=o.user_id where o.id=_order for update of o;
  if c is null or st <> 'Completado' or total_mxn is null then return; end if;

  purchase_mxn:=coalesce((public.points_config()->>'purchase_mxn')::numeric,10);
  purchase_points:=coalesce((public.points_config()->>'purchase_points')::integer,1);
  pts:=floor(total_mxn / nullif(purchase_mxn,0))::integer * purchase_points;
  if pts>0 then perform public.points_write(_actor,c,pts,'purchase','Recompensa por compra','order:'||_order::text,_order,null,jsonb_build_object('gross_mxn',total_mxn,'purchase_mxn',purchase_mxn,'purchase_points',purchase_points)); end if;

  if applied and code is not null then
    select owner.id into inviter from public.finance_customers owner where upper(owner.referral_code)=upper(code) and owner.id <> c limit 1;
    min_mxn:=coalesce((public.points_config()->>'referral_min_mxn')::numeric,100);
    refpts:=coalesce((public.points_config()->>'referrer_points')::integer,0);
    newpts:=coalesce((public.points_config()->>'new_customer_points')::integer,0);
    if inviter is not null and total_mxn >= min_mxn then
      if refpts>0 then perform public.points_write(_actor,inviter,refpts,'referral_inviter','Bono por compra de referido','referral:order:'||_order::text,_order,null,jsonb_build_object('gross_mxn',total_mxn,'invited_customer_id',c)); end if;
      if newpts>0 then perform public.points_write(_actor,c,newpts,'referral_new','Bono de bienvenida por referido','referral:new:'||_order::text,_order,null,jsonb_build_object('gross_mxn',total_mxn,'inviter_customer_id',inviter)); end if;
      update public.orders set referral_points=refpts where id=_order;
      update public.finance_referrals set status='rewarded', completed_at=coalesce(completed_at,now()) where invited_customer_id=c and upper(referral_code)=upper(code);
    end if;
  end if;
end;
$$;

create or replace function public.referral_checkout_status()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare c uuid; own_code text; linked_code text; linked_owner jsonb; uses integer; purchases integer; points integer;
begin
  c:=public.finance_ensure_customer(auth.uid());
  select fc.referral_code into own_code from public.finance_customers fc where fc.id=c;
  select fr.referral_code, jsonb_build_object('username',coalesce(nullif(p.username,''),'Cliente ANITRAX'),'display_name',coalesce(nullif(p.full_name,''),nullif(p.username,''),'Cliente ANITRAX'),'avatar_url',nullif(p.avatar_url,''))
    into linked_code, linked_owner
  from public.finance_referrals fr join public.finance_customers owner on owner.id=fr.inviter_customer_id join public.profiles p on p.id=owner.profile_id
  where fr.invited_customer_id=c and fr.status <> 'cancelled' order by fr.created_at desc limit 1;
  select count(distinct o.id)::integer, coalesce(sum(o.referral_points),0)::integer into purchases, points
  from public.orders o
  where o.referral_applied and o.referral_code is not null and upper(o.referral_code)=upper(own_code) and o.status='Completado';
  select count(distinct o.user_id)::integer into uses from public.orders o where o.referral_applied and o.referral_code is not null and upper(o.referral_code)=upper(own_code) and o.status='Completado';
  return jsonb_build_object('available',linked_code is not null,'code',own_code,'linked_code',linked_code,'linked_owner',linked_owner,'status',case when linked_code is null then null else 'pending' end,'uses',uses,'purchases',purchases,'points_generated',points);
end;
$$;

revoke all on function public.referral_checkout_status() from public;
grant execute on function public.referral_checkout_status() to authenticated;

create or replace function public.points_overview()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare c uuid; v_code text;
begin
  c:=public.finance_ensure_customer(auth.uid());
  select fc.referral_code into v_code from public.finance_customers fc where fc.id=c;
  return jsonb_build_object(
    'customer_id',c,'referral_code',coalesce(v_code,''),'balance',coalesce(public.points_balance(c),0),'debt',coalesce(public.points_debt(c),0),
    'earned',coalesce((select sum(points_delta) from public.finance_points_movements where customer_id=c and points_delta>0),0),
    'used',abs(coalesce((select sum(points_delta) from public.finance_points_movements where customer_id=c and points_delta<0),0)),
    'config',public.points_config(),
    'movements',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select * from public.finance_points_movements where customer_id=c order by created_at desc limit 100) x),'[]'::jsonb),
    'referrals',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select fr.id,fr.status,fr.created_at,true as invited_by_me,fr.reward_snapshot,
        jsonb_build_object('username',coalesce(nullif(p.username,''),'Cliente ANITRAX'),'display_name',coalesce(nullif(p.full_name,''),nullif(p.username,''),'Cliente ANITRAX'),'avatar_url',nullif(p.avatar_url,'')) as invited_user,
        count(distinct o.id)::integer as used_count,
        coalesce(sum(pm.points_delta) filter(where pm.operation_type='referral_inviter' and pm.points_delta>0),0)::integer as points_generated
      from public.finance_referrals fr join public.finance_customers invited on invited.id=fr.invited_customer_id join public.profiles p on p.id=invited.profile_id
      left join public.orders o on o.user_id=invited.profile_id and o.referral_applied and o.referral_code is not null and upper(o.referral_code)=upper(fr.referral_code) and o.status='Completado'
      left join public.finance_points_movements pm on pm.order_id=o.id and pm.operation_type='referral_inviter' and pm.points_delta>0
      where fr.inviter_customer_id=c group by fr.id,fr.status,fr.created_at,fr.reward_snapshot,p.username,p.full_name,p.avatar_url
      union all
      select fr.id,fr.status,fr.created_at,false as invited_by_me,fr.reward_snapshot,
        jsonb_build_object('username',coalesce(nullif(p.username,''),'Cliente ANITRAX'),'display_name',coalesce(nullif(p.full_name,''),nullif(p.username,''),'Cliente ANITRAX'),'avatar_url',nullif(p.avatar_url,'')) as invited_user,
        count(distinct o.id)::integer as used_count,0::integer as points_generated
      from public.finance_referrals fr join public.finance_customers owner on owner.id=fr.inviter_customer_id join public.profiles p on p.id=owner.profile_id
      left join public.orders o on o.user_id=auth.uid() and o.referral_applied and o.referral_code is not null and upper(o.referral_code)=upper(fr.referral_code) and o.status='Completado'
      where fr.invited_customer_id=c group by fr.id,fr.status,fr.created_at,fr.reward_snapshot,p.username,p.full_name,p.avatar_url
    ) x),'[]'::jsonb)
  );
end;
$$;

revoke all on function public.points_overview() from public;
grant execute on function public.points_overview() to authenticated;

notify pgrst, 'reload schema';

-- Wallet currency settlement: quote and charge balances across MXN/USD.
-- The selected checkout currency is the display/ledger currency of the order;
-- the underlying wallet account is debited in its stored currency.

create or replace function public.wallet_mxn_per_usd()
returns numeric
language sql stable security definer set search_path=public,pg_temp
as $$
  select coalesce((select nullif(mxn_per_usd, 0) from public.store_settings limit 1), 18.40::numeric);
$$;

create or replace function public.wallet_balance_in_currency(_customer uuid, _currency text, _bucket text)
returns numeric
language sql stable security definer set search_path=public,pg_temp
as $$
  select coalesce(sum(
    a.balance * case
      when upper(a.currency) = upper(_currency) then 1
      when upper(_currency) = 'MXN' and upper(a.currency) = 'USD' then public.wallet_mxn_per_usd()
      when upper(_currency) = 'USD' and upper(a.currency) = 'MXN' then 1 / public.wallet_mxn_per_usd()
      else 0
    end
  ), 0)
  from public.finance_wallet_accounts a
  where a.customer_id = _customer and a.bucket = _bucket;
$$;

create or replace function public.wallet_overview()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer uuid := public.wallet_customer();
  v_config jsonb := public.wallet_config();
  v_recharged numeric := public.wallet_balance_in_currency(v_customer, 'MXN', 'recharged');
  v_promotional numeric := public.wallet_balance_in_currency(v_customer, 'MXN', 'promotional');
  v_movements jsonb;
  v_requests jsonb;
begin
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
    into v_movements
  from (
    select m.id,m.amount_delta,m.created_at,m.bucket,m.currency,m.operation_id,o.operation_type,m.status,m.reason,m.order_id,null::bigint as order_number
    from public.finance_wallet_movements m
    join public.finance_operations o on o.id=m.operation_id
    where m.customer_id=v_customer
    order by m.created_at desc
    limit 100
  ) x;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
    into v_requests
  from (
    select r.id,r.status,r.created_at,r.reviewed_at,r.resolution,r.amount,r.currency,
           coalesce(pm.name,'') as method_name,r.reference,r.receipt_path
    from public.finance_requests r
    left join public.payment_methods pm on pm.id=r.method_id
    where r.customer_id=v_customer
    order by r.created_at desc
    limit 50
  ) x;

  return jsonb_build_object(
    'customer_id',v_customer,
    'enabled',coalesce((select enabled from public.finance_modules where code='wallet' limit 1),false),
    'config',v_config,
    'recharged',v_recharged,
    'promotional',v_promotional,
    'movements',v_movements,
    'requests',v_requests
  );
end;
$$;

create or replace function public.wallet_quote(_currency text,_points integer,_use_real boolean,_use_promo boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer uuid := public.wallet_customer();
  v_currency text := upper(_currency);
  v_real numeric := public.wallet_balance_in_currency(v_customer, v_currency, 'recharged');
  v_promo numeric := public.wallet_balance_in_currency(v_customer, v_currency, 'promotional');
  v_total numeric := 0;
  v_due numeric := 0;
  v_config jsonb := public.wallet_config();
  v_used_real numeric := 0;
  v_used_promo numeric := 0;
begin
  select coalesce(sum(case when v_currency='USD' then coalesce(p.price_usd,0) else p.price_mxn end*c.quantity),0)
    into v_total
  from public.cart_items c
  join public.products p on p.id=c.product_id
  where c.user_id=auth.uid();

  if _use_real then v_used_real := least(v_real, v_total); end if;
  if _use_promo then v_used_promo := least(v_promo, greatest(v_total-v_used_real,0)); end if;
  v_due := greatest(v_total-v_used_real-v_used_promo,0);

  return jsonb_build_object(
    'points',jsonb_build_object('enabled',false,'balance',0,'requested',coalesce(_points,0),'discount',0,'currency',v_currency),
    'wallet',jsonb_build_object(
      'active',coalesce((select enabled from public.finance_modules where code='wallet' limit 1),false),
      'recharged_balance',v_real,
      'promotional_balance',v_promo,
      'recharged',v_used_real,
      'promotional',v_used_promo,
      'due',v_due,
      'promo_max_percent',(v_config->>'promo_max_percent')::numeric
    )
  );
end;
$$;

-- The Wallet form explicitly collects MXN. Future recharge requests therefore
-- enter the MXN ledger; older USD balances remain usable through conversion.
create or replace function public.wallet_request_recharge(_amount numeric,_method uuid,_reference text,_receipt text,_key text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer uuid:=public.wallet_customer();
  v_module uuid;
  v_config jsonb:=public.wallet_config();
  v_existing public.finance_requests;
  v_pending integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into v_module from public.finance_modules where code='wallet' and enabled limit 1;
  if v_module is null then raise exception 'wallet_disabled'; end if;
  if _amount <= 0 or _amount < (v_config->>'recharge_min')::numeric or _amount > (v_config->>'recharge_max')::numeric then raise exception 'invalid_recharge_amount'; end if;
  if nullif(btrim(coalesce(_reference,'')),'') is null or nullif(btrim(coalesce(_receipt,'')),'') is null then raise exception 'recharge_evidence_required'; end if;
  select count(*) into v_pending from public.finance_requests where customer_id=v_customer and module_id=v_module and status in ('pending','in_review');
  if v_pending >= (v_config->>'max_pending_requests')::integer then raise exception 'too_many_pending_recharges'; end if;
  select * into v_existing from public.finance_requests where customer_id=v_customer and module_id=v_module and idempotency_key=_key limit 1;
  if found then return jsonb_build_object('id',v_existing.id,'status',v_existing.status,'reused',true); end if;
  if not exists(select 1 from public.payment_methods where id=_method and active and archived_at is null) then raise exception 'payment_method_unavailable'; end if;
  insert into public.finance_requests(customer_id,module_id,request_type,status,amount,currency,method_id,reference,receipt_path,idempotency_key)
    values(v_customer,v_module,'recharge','pending',_amount,'MXN',_method,btrim(_reference),btrim(_receipt),_key)
    returning * into v_existing;
  insert into public.finance_audit_log(table_name,action,record_id,customer_id,actor_id,kind,status,amount,note)
    values('finance_requests','insert',v_existing.id,v_customer,auth.uid(),'recharge','pending',_amount,'Solicitud de recarga creada');
  return jsonb_build_object('id',v_existing.id,'status',v_existing.status,'reused',false);
end;
$$;

create or replace function public.wallet_charge_order(_customer uuid,_order uuid,_currency text,_recharged numeric,_promotional numeric,_key text)
returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_module uuid;
  v_account public.finance_wallet_accounts;
  v_operation public.finance_operations;
  v_currency text := upper(_currency);
  v_rate numeric := public.wallet_mxn_per_usd();
  v_factor numeric;
  v_capacity numeric;
  v_take numeric;
  v_actual numeric;
  v_remaining numeric;
  v_bucket text;
begin
  if _recharged < 0 or _promotional < 0 then raise exception 'invalid_wallet_charge'; end if;
  select id into v_module from public.finance_modules where code='wallet' and enabled limit 1;
  if v_module is null then raise exception 'wallet_disabled'; end if;

  v_bucket := 'recharged';
  v_remaining := coalesce(_recharged,0);
  while v_remaining > 0 loop
    v_take := 0;
    for v_account in
      select * from public.finance_wallet_accounts
      where customer_id=_customer and bucket=v_bucket and upper(currency) in ('MXN','USD') and balance > 0
      order by case when upper(currency)=v_currency then 0 else 1 end, currency
      for update
    loop
      v_factor := case
        when upper(v_account.currency)=v_currency then 1
        when v_currency='MXN' and upper(v_account.currency)='USD' then v_rate
        when v_currency='USD' and upper(v_account.currency)='MXN' then 1/v_rate
        else 0
      end;
      if v_factor <= 0 then continue; end if;
      v_capacity := v_account.balance * v_factor;
      v_take := least(v_remaining, v_capacity);
      if v_take > 0 then
        v_actual := v_take / v_factor;
        insert into public.finance_operations(customer_id,module_id,operation_type,status,amount,currency,order_id,actor_id,idempotency_key,reason)
          values(_customer,v_module,'purchase','completed',v_actual,upper(v_account.currency),_order,auth.uid(),_key||':real:'||upper(v_account.currency),'Pago de pedido con saldo real')
          returning * into v_operation;
        update public.finance_wallet_accounts set balance=balance-v_actual,updated_at=now() where id=v_account.id;
        insert into public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta,bucket,currency,operation_type,reason,order_id)
          values(_customer,v_account.id,v_operation.id,-v_actual,v_bucket,upper(v_account.currency),'purchase','Pago de pedido con saldo real',_order);
        v_remaining := v_remaining-v_take;
      end if;
      exit when v_remaining <= 0;
    end loop;
    if v_take <= 0 then raise exception 'insufficient_wallet_balance'; end if;
  end loop;

  v_bucket := 'promotional';
  v_remaining := coalesce(_promotional,0);
  while v_remaining > 0 loop
    v_take := 0;
    for v_account in
      select * from public.finance_wallet_accounts
      where customer_id=_customer and bucket=v_bucket and upper(currency) in ('MXN','USD') and balance > 0
      order by case when upper(currency)=v_currency then 0 else 1 end, currency
      for update
    loop
      v_factor := case
        when upper(v_account.currency)=v_currency then 1
        when v_currency='MXN' and upper(v_account.currency)='USD' then v_rate
        when v_currency='USD' and upper(v_account.currency)='MXN' then 1/v_rate
        else 0
      end;
      if v_factor <= 0 then continue; end if;
      v_capacity := v_account.balance * v_factor;
      v_take := least(v_remaining, v_capacity);
      if v_take > 0 then
        v_actual := v_take / v_factor;
        insert into public.finance_operations(customer_id,module_id,operation_type,status,amount,currency,order_id,actor_id,idempotency_key,reason)
          values(_customer,v_module,'purchase','completed',v_actual,upper(v_account.currency),_order,auth.uid(),_key||':promo:'||upper(v_account.currency),'Pago de pedido con saldo promocional')
          returning * into v_operation;
        update public.finance_wallet_accounts set balance=balance-v_actual,updated_at=now() where id=v_account.id;
        insert into public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta,bucket,currency,operation_type,reason,order_id)
          values(_customer,v_account.id,v_operation.id,-v_actual,v_bucket,upper(v_account.currency),'purchase','Pago de pedido con saldo promocional',_order);
        v_remaining := v_remaining-v_take;
      end if;
      exit when v_remaining <= 0;
    end loop;
    if v_take <= 0 then raise exception 'insufficient_promotional_balance'; end if;
  end loop;

  return true;
end;
$$;

create or replace function public.checkout_wallet(_currency text,_ld text,_method text,_points integer default 0,_use_real boolean default false,_use_promo boolean default false,_key text default null,_referral_code text default null,_use_referral boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid();
  v_key text:=nullif(btrim(coalesce(_key,'')),'');
  v_existing public.orders;
  v_order public.orders;
  v_item record;
  v_total numeric(12,2):=0;
  v_customer uuid;
  v_real numeric:=0;
  v_promo numeric:=0;
  v_use_real numeric:=0;
  v_use_promo numeric:=0;
  v_due numeric:=0;
  v_status public.order_status;
  v_payment text:='ANITRAX Wallet';
  v_referral_code text;
  v_referral_applied boolean:=false;
  v_currency text:=upper(_currency);
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if v_key is null or length(v_key)<8 or length(v_key)>100 then raise exception 'invalid_checkout_key'; end if;
  if nullif(btrim(coalesce(_ld,'')),'') is null then raise exception 'missing_free_fire_id'; end if;
  if coalesce(_points,0)<>0 then raise exception 'points_are_not_available_in_phase_6'; end if;
  if nullif(btrim(coalesce(_method,'')),'') is not null then raise exception 'wallet_only_checkout'; end if;
  if not coalesce(_use_real,false) and not coalesce(_use_promo,false) then raise exception 'wallet_required'; end if;

  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if found then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;

  v_customer:=public.wallet_customer();
  if coalesce(_use_referral, false) then
    select fr.referral_code into v_referral_code from public.finance_referrals fr where fr.invited_customer_id=v_customer and fr.status <> 'cancelled' order by fr.created_at desc limit 1;
    if v_referral_code is null and nullif(btrim(coalesce(_referral_code,'')),'') is not null then raise exception 'invalid_referral_code'; end if;
    if v_referral_code is not null and nullif(btrim(coalesce(_referral_code,'')),'') is not null and upper(v_referral_code) <> upper(btrim(_referral_code)) then raise exception 'referral_code_mismatch'; end if;
    v_referral_applied:=v_referral_code is not null;
  end if;

  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd,p.active,p.available from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id for update of c loop
    if not v_item.active or not v_item.available then raise exception 'product_unavailable'; end if;
    if v_currency='USD' then
      if v_item.price_usd is null then raise exception 'product_currency_unavailable'; end if;
      v_total:=v_total+(v_item.price_usd*v_item.quantity);
    else
      v_total:=v_total+(v_item.price_mxn*v_item.quantity);
    end if;
  end loop;
  if v_total<=0 then raise exception 'empty_cart'; end if;

  v_real:=public.wallet_balance_in_currency(v_customer,v_currency,'recharged');
  v_promo:=public.wallet_balance_in_currency(v_customer,v_currency,'promotional');
  if _use_real then v_use_real:=least(v_real,v_total); end if;
  if _use_promo then v_use_promo:=least(v_promo,greatest(v_total-v_use_real,0)); end if;
  v_due:=greatest(v_total-v_use_real-v_use_promo,0);
  if v_due>0 then raise exception 'wallet_balance_insufficient'; end if;

  v_status:='Pago confirmado';
  insert into public.orders(user_id,free_fire_id,currency,total,total_mxn_snapshot,payment_method,payment_method_id,payment_method_snapshot,payment_instructions,payment_reference,pending_total,pending_total_mxn,wallet_recharged,wallet_promotional,referral_code,referral_applied,status)
  values(v_user,btrim(_ld),v_currency,v_total,case when v_currency='MXN' then v_total else null end,v_payment,null,'{}'::jsonb,'Pedido pagado con ANITRAX Wallet.','',0,case when v_currency='MXN' then 0 else null end,v_use_real,v_use_promo,v_referral_code,v_referral_applied,v_status) returning * into v_order;
  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id loop
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price,unit_price_mxn_snapshot) values(v_order.id,v_item.product_id,v_item.name,v_item.quantity,case when v_currency='USD' then v_item.price_usd else v_item.price_mxn end,v_item.price_mxn);
  end loop;
  insert into public.commerce_checkout_keys(checkout_key,user_id,order_id,identity_hash,request_hash,request_snapshot) values(v_key,v_user,v_order.id,md5(v_user::text||':'||btrim(_ld)),md5(coalesce(v_currency,'')||':wallet:'||v_total::text),jsonb_build_object('currency',v_currency,'ld',btrim(_ld),'method',v_payment,'total',v_total,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo));
  insert into public.order_events(order_id,actor_id,previous_status,status,reason) values(v_order.id,v_user,null,v_status,'Pedido pagado íntegramente con ANITRAX Wallet');
  perform public.wallet_charge_order(v_customer,v_order.id,v_currency,v_use_real,v_use_promo,v_key);
  delete from public.cart_items where user_id=v_user;
  return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'status',v_order.status,'total',v_order.total,'currency',v_order.currency,'pending_total',0,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo,'referral_code',v_referral_code,'referral_applied',v_referral_applied,'reused',false);
exception when unique_violation then
  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if v_existing.id is not null then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;
  raise;
end;
$$;

create or replace function public.wallet_admin_overview()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_config jsonb:=public.wallet_config();
  v_customers jsonb;
  v_movements jsonb;
  v_requests jsonb;
  v_audit jsonb;
  v_recharged numeric;
  v_promotional numeric;
  v_pending numeric;
begin
  if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin_required'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',c.profile_id,
    'username',coalesce(p.username,''),
    'customer_code',coalesce(p.customer_code,''),
    'recharged',public.wallet_balance_in_currency(c.id,'MXN','recharged'),
    'promotional',public.wallet_balance_in_currency(c.id,'MXN','promotional')
  )),'[]'::jsonb)
  into v_customers
  from public.finance_customers c join public.profiles p on p.id=c.profile_id;
  select coalesce(sum(public.wallet_balance_in_currency(c.id,'MXN','recharged')),0),coalesce(sum(public.wallet_balance_in_currency(c.id,'MXN','promotional')),0)
    into v_recharged,v_promotional
  from public.finance_customers c;
  select count(*) into v_pending from public.finance_requests where status in ('pending','in_review');
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_requests from (select r.id,r.customer_id,r.status,r.created_at,r.reviewed_at,r.resolution,r.amount,r.currency,coalesce(pm.name,'') as method_name,r.reference,r.receipt_path from public.finance_requests r left join public.payment_methods pm on pm.id=r.method_id order by r.created_at desc limit 200) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_movements from (select m.id,m.customer_id,m.amount_delta,m.created_at,m.bucket,m.currency,m.operation_id,o.operation_type,m.status,m.reason,m.order_id,null::bigint as order_number from public.finance_wallet_movements m join public.finance_operations o on o.id=m.operation_id order by m.created_at desc limit 200) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_audit from (select id,created_at,table_name,action,record_id,customer_id,actor_id::text as actor,database_role,kind,status,amount::text,note from public.finance_audit_log order by created_at desc limit 200) x;
  return jsonb_build_object('config',v_config,'customers',v_customers,'movements',v_movements,'requests',v_requests,'audit',v_audit,'stats',jsonb_build_object('recharged',v_recharged,'promotional',v_promotional,'pending',v_pending));
end;
$$;

revoke all on function public.wallet_mxn_per_usd(),public.wallet_balance_in_currency(uuid,text,text) from public,anon,authenticated;
notify pgrst,'reload schema';

-- ANITRAX phase 6b: wallet settlement inside checkout.
-- Wallet is an internal ledger; no external charge is made here.

create or replace function public.wallet_charge_order(_customer uuid, _order uuid, _currency text, _recharged numeric, _promotional numeric, _key text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_module uuid; v_account public.finance_wallet_accounts; v_operation public.finance_operations;
begin
  if _recharged < 0 or _promotional < 0 then raise exception 'invalid_wallet_charge'; end if;
  select id into v_module from public.finance_modules where code='wallet' and enabled limit 1;
  if v_module is null then raise exception 'wallet_disabled'; end if;
  if _recharged > 0 then
    select * into v_account from public.finance_wallet_accounts where customer_id=_customer and currency=upper(_currency) and bucket='recharged' for update;
    if not found or v_account.balance < _recharged then raise exception 'insufficient_wallet_balance'; end if;
    insert into public.finance_operations(customer_id,module_id,operation_type,status,amount,currency,order_id,actor_id,idempotency_key,reason) values(_customer,v_module,'purchase','completed',_recharged,upper(_currency),_order,auth.uid(),_key||':real','Pago de pedido con saldo real') returning * into v_operation;
    update public.finance_wallet_accounts set balance=balance-_recharged,updated_at=now() where id=v_account.id;
    insert into public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta,bucket,currency,operation_type,reason,order_id) values(_customer,v_account.id,v_operation.id,-_recharged,'recharged',upper(_currency),'purchase','Pago de pedido con saldo real',_order);
  end if;
  if _promotional > 0 then
    select * into v_account from public.finance_wallet_accounts where customer_id=_customer and currency=upper(_currency) and bucket='promotional' for update;
    if not found or v_account.balance < _promotional then raise exception 'insufficient_promotional_balance'; end if;
    insert into public.finance_operations(customer_id,module_id,operation_type,status,amount,currency,order_id,actor_id,idempotency_key,reason) values(_customer,v_module,'purchase','completed',_promotional,upper(_currency),_order,auth.uid(),_key||':promo','Pago de pedido con saldo promocional') returning * into v_operation;
    update public.finance_wallet_accounts set balance=balance-_promotional,updated_at=now() where id=v_account.id;
    insert into public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta,bucket,currency,operation_type,reason,order_id) values(_customer,v_account.id,v_operation.id,-_promotional,'promotional',upper(_currency),'purchase','Pago de pedido con saldo promocional',_order);
  end if;
  return true;
end;
$$;

create or replace function public.checkout_wallet(_currency text,_ld text,_method text,_points integer default 0,_use_real boolean default false,_use_promo boolean default false,_key text default null,_referral_code text default null,_use_referral boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid(); v_key text:=nullif(btrim(coalesce(_key,'')),''); v_existing public.orders; v_method public.payment_methods; v_order public.orders; v_item record; v_total numeric(12,2):=0; v_customer uuid; v_real numeric:=0; v_promo numeric:=0; v_use_real numeric:=0; v_use_promo numeric:=0; v_due numeric:=0; v_status public.order_status; v_payment text;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if v_key is null or length(v_key)<8 or length(v_key)>100 then raise exception 'invalid_checkout_key'; end if;
  if nullif(btrim(coalesce(_ld,'')),'') is null then raise exception 'missing_free_fire_id'; end if;
  if coalesce(_points,0)<>0 then raise exception 'points_are_not_available_in_phase_6'; end if;
  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if found then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;
  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd,p.active,p.available from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id for update of c loop
    if not v_item.active or not v_item.available then raise exception 'product_unavailable'; end if;
    if upper(_currency)='USD' then if v_item.price_usd is null then raise exception 'product_currency_unavailable'; end if; v_total:=v_total+(v_item.price_usd*v_item.quantity); else v_total:=v_total+(v_item.price_mxn*v_item.quantity); end if;
  end loop;
  if v_total<=0 then raise exception 'empty_cart'; end if;
  v_customer:=public.wallet_customer();
  select coalesce(sum(balance),0) into v_real from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='recharged';
  select coalesce(sum(balance),0) into v_promo from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='promotional';
  if _use_real then v_use_real:=least(v_real,v_total); end if;
  if _use_promo then v_use_promo:=least(v_promo,greatest(v_total-v_use_real,0)); end if;
  v_due:=greatest(v_total-v_use_real-v_use_promo,0);
  if v_due>0 then
    select * into v_method from public.payment_methods where (id::text=_method or slug=_method) and active and archived_at is null limit 1;
    if not found then raise exception 'payment_method_unavailable'; end if;
    v_payment:=v_method.name;
  else
    v_payment:='ANITRAX Wallet';
  end if;
  v_status:=case when v_due=0 then 'Pago confirmado' else 'Pendiente de pago' end;
  insert into public.orders(user_id,free_fire_id,currency,total,total_mxn_snapshot,payment_method,payment_method_id,payment_method_snapshot,payment_instructions,payment_reference,pending_total,pending_total_mxn,wallet_recharged,wallet_promotional,referral_code,referral_applied,status)
  values(v_user,btrim(_ld),upper(_currency),v_total,case when upper(_currency)='MXN' then v_total else null end,v_payment,case when v_due>0 then v_method.id else null end,case when v_due>0 then to_jsonb(v_method) else '{}'::jsonb end,case when v_due>0 then v_method.instructions else 'Pedido pagado con ANITRAX Wallet.' end,'',v_due,case when upper(_currency)='MXN' then v_due else null end,v_use_real,v_use_promo,nullif(btrim(coalesce(_referral_code,'')),''),false,v_status) returning * into v_order;
  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id loop
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price,unit_price_mxn_snapshot) values(v_order.id,v_item.product_id,v_item.name,v_item.quantity,case when upper(_currency)='USD' then v_item.price_usd else v_item.price_mxn end,v_item.price_mxn);
  end loop;
  insert into public.commerce_checkout_keys(checkout_key,user_id,order_id,identity_hash,request_hash,request_snapshot) values(v_key,v_user,v_order.id,md5(v_user::text||':'||btrim(_ld)),md5(coalesce(_currency,'')||':'||coalesce(_method,'')||':'||v_total::text),jsonb_build_object('currency',upper(_currency),'ld',btrim(_ld),'method',v_payment,'total',v_total,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo));
  insert into public.order_events(order_id,actor_id,previous_status,status,reason) values(v_order.id,v_user,null,v_status,case when v_due=0 then 'Pedido pagado íntegramente con ANITRAX Wallet' else 'Pedido creado mediante checkout' end);
  if v_use_real>0 or v_use_promo>0 then perform public.wallet_charge_order(v_customer,v_order.id,_currency,v_use_real,v_use_promo,v_key); end if;
  delete from public.cart_items where user_id=v_user;
  return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'status',v_order.status,'total',v_order.total,'currency',v_order.currency,'pending_total',v_due,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo,'reused',false);
exception when unique_violation then
  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if v_existing.id is not null then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;
  raise;
end;
$$;

revoke all on function public.wallet_charge_order(uuid,uuid,text,numeric,numeric,text) from public,anon;
grant execute on function public.wallet_charge_order(uuid,uuid,text,numeric,numeric,text) to authenticated;
notify pgrst,'reload schema';

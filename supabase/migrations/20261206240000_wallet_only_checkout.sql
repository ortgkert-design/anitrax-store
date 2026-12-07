-- ANITRAX STORE: el carrito se liquida únicamente con saldo WALLET.
-- Las recargas se mantienen separadas y se revisan manualmente por Zelle.
create or replace function public.checkout_wallet(_currency text,_ld text,_method text,_points integer default 0,_use_real boolean default false,_use_promo boolean default false,_key text default null,_referral_code text default null,_use_referral boolean default false)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid(); v_key text:=nullif(btrim(coalesce(_key,'')),''); v_existing public.orders; v_order public.orders; v_item record; v_total numeric(12,2):=0; v_customer uuid; v_real numeric:=0; v_promo numeric:=0; v_use_real numeric:=0; v_use_promo numeric:=0; v_due numeric:=0; v_status public.order_status; v_payment text:='ANITRAX Wallet'; v_referral_code text; v_referral_applied boolean:=false;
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
    select fr.referral_code into v_referral_code
    from public.finance_referrals fr
    where fr.invited_customer_id=v_customer and fr.status <> 'cancelled'
    order by fr.created_at desc limit 1;
    if v_referral_code is null and nullif(btrim(coalesce(_referral_code,'')),'') is not null then raise exception 'invalid_referral_code'; end if;
    if v_referral_code is not null and nullif(btrim(coalesce(_referral_code,''))) is not null and upper(v_referral_code) <> upper(btrim(_referral_code)) then raise exception 'referral_code_mismatch'; end if;
    v_referral_applied:=v_referral_code is not null;
  end if;

  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd,p.active,p.available from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id for update of c loop
    if not v_item.active or not v_item.available then raise exception 'product_unavailable'; end if;
    if upper(_currency)='USD' then
      if v_item.price_usd is null then raise exception 'product_currency_unavailable'; end if;
      v_total:=v_total+(v_item.price_usd*v_item.quantity);
    else
      v_total:=v_total+(v_item.price_mxn*v_item.quantity);
    end if;
  end loop;
  if v_total<=0 then raise exception 'empty_cart'; end if;

  select coalesce(sum(balance),0) into v_real from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='recharged';
  select coalesce(sum(balance),0) into v_promo from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='promotional';
  if _use_real then v_use_real:=least(v_real,v_total); end if;
  if _use_promo then v_use_promo:=least(v_promo,greatest(v_total-v_use_real,0)); end if;
  v_due:=greatest(v_total-v_use_real-v_use_promo,0);
  if v_due>0 then raise exception 'wallet_balance_insufficient'; end if;

  v_status:='Pago confirmado';
  insert into public.orders(user_id,free_fire_id,currency,total,total_mxn_snapshot,payment_method,payment_method_id,payment_method_snapshot,payment_instructions,payment_reference,pending_total,pending_total_mxn,wallet_recharged,wallet_promotional,referral_code,referral_applied,status)
  values(v_user,btrim(_ld),upper(_currency),v_total,case when upper(_currency)='MXN' then v_total else null end,v_payment,null,'{}'::jsonb,'Pedido pagado con ANITRAX Wallet.','',0,case when upper(_currency)='MXN' then 0 else null end,v_use_real,v_use_promo,v_referral_code,v_referral_applied,v_status) returning * into v_order;
  for v_item in select c.product_id,c.quantity,p.name,p.price_mxn,p.price_usd from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=v_user order by c.id loop
    insert into public.order_items(order_id,product_id,product_name,quantity,unit_price,unit_price_mxn_snapshot) values(v_order.id,v_item.product_id,v_item.name,v_item.quantity,case when upper(_currency)='USD' then v_item.price_usd else v_item.price_mxn end,v_item.price_mxn);
  end loop;
  insert into public.commerce_checkout_keys(checkout_key,user_id,order_id,identity_hash,request_hash,request_snapshot) values(v_key,v_user,v_order.id,md5(v_user::text||':'||btrim(_ld)),md5(coalesce(_currency,'')||':wallet:'||v_total::text),jsonb_build_object('currency',upper(_currency),'ld',btrim(_ld),'method',v_payment,'total',v_total,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo,'referral_code',v_referral_code));
  insert into public.order_events(order_id,actor_id,previous_status,status,reason) values(v_order.id,v_user,null,v_status,'Pedido pagado íntegramente con ANITRAX Wallet');
  perform public.wallet_charge_order(v_customer,v_order.id,_currency,v_use_real,v_use_promo,v_key);
  delete from public.cart_items where user_id=v_user;
  return jsonb_build_object('order_id',v_order.id,'order_number',v_order.order_number,'status',v_order.status,'total',v_order.total,'currency',v_order.currency,'pending_total',0,'wallet_recharged',v_use_real,'wallet_promotional',v_use_promo,'referral_code',v_referral_code,'referral_applied',v_referral_applied,'reused',false);
exception when unique_violation then
  select o.* into v_existing from public.orders o join public.commerce_checkout_keys k on k.order_id=o.id where k.user_id=v_user and k.checkout_key=v_key limit 1;
  if v_existing.id is not null then return jsonb_build_object('order_id',v_existing.id,'order_number',v_existing.order_number,'status',v_existing.status,'reused',true); end if;
  raise;
end;
$$;

revoke all on function public.checkout_wallet(text,text,text,integer,boolean,boolean,text,text,boolean) from public, anon;
grant execute on function public.checkout_wallet(text,text,text,integer,boolean,boolean,text,text,boolean) to authenticated;

notify pgrst, 'reload schema';

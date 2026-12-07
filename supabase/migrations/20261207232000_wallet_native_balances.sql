-- Expose native MXN/USD Wallet balances alongside the selected-currency quote.
create or replace function public.wallet_quote(_currency text,_points integer,_use_real boolean,_use_promo boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_customer uuid:=public.wallet_customer();
  v_currency text:=upper(_currency);
  v_real numeric:=public.wallet_balance_in_currency(v_customer,v_currency,'recharged');
  v_promo numeric:=public.wallet_balance_in_currency(v_customer,v_currency,'promotional');
  v_real_mxn numeric:=public.wallet_balance_in_currency(v_customer,'MXN','recharged');
  v_real_usd numeric:=public.wallet_balance_in_currency(v_customer,'USD','recharged');
  v_promo_mxn numeric:=public.wallet_balance_in_currency(v_customer,'MXN','promotional');
  v_promo_usd numeric:=public.wallet_balance_in_currency(v_customer,'USD','promotional');
  v_total numeric:=0;
  v_due numeric:=0;
  v_config jsonb:=public.wallet_config();
  v_used_real numeric:=0;
  v_used_promo numeric:=0;
begin
  select coalesce(sum(case when v_currency='USD' then coalesce(p.price_usd,0) else p.price_mxn end*c.quantity),0)
    into v_total
  from public.cart_items c
  join public.products p on p.id=c.product_id
  where c.user_id=auth.uid();

  if _use_real then v_used_real:=least(v_real,v_total); end if;
  if _use_promo then v_used_promo:=least(v_promo,greatest(v_total-v_used_real,0)); end if;
  v_due:=greatest(v_total-v_used_real-v_used_promo,0);

  return jsonb_build_object(
    'points',jsonb_build_object('enabled',false,'balance',0,'requested',coalesce(_points,0),'discount',0,'currency',v_currency),
    'wallet',jsonb_build_object(
      'active',coalesce((select enabled from public.finance_modules where code='wallet' limit 1),false),
      'recharged_balance',v_real,
      'promotional_balance',v_promo,
      'recharged',v_used_real,
      'promotional',v_used_promo,
      'due',v_due,
      'promo_max_percent',(v_config->>'promo_max_percent')::numeric,
      'native',jsonb_build_object(
        'MXN',jsonb_build_object('recharged',v_real_mxn,'promotional',v_promo_mxn),
        'USD',jsonb_build_object('recharged',v_real_usd,'promotional',v_promo_usd)
      )
    )
  );
end;
$$;
notify pgrst,'reload schema';

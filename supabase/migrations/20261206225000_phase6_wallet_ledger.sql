-- ANITRAX phase 6: WALLET ledger and manual recharge workflow.
-- PAY and POINTS remain separate. No balances are seeded.

create table if not exists public.finance_modules (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.finance_customers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','suspended','archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.finance_operations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete restrict,
  module_id uuid not null references public.finance_modules(id) on delete restrict,
  operation_type text not null,
  status text not null default 'completed',
  amount numeric(18,2) not null default 0 check (amount >= 0),
  currency text not null default 'USD',
  order_id uuid references public.orders(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  idempotency_key text not null,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (customer_id, module_id, idempotency_key)
);

create table if not exists public.finance_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete restrict,
  module_id uuid not null references public.finance_modules(id) on delete restrict,
  request_type text not null,
  status text not null default 'pending',
  amount numeric(18,2) not null check (amount > 0),
  currency text not null default 'USD',
  method_id uuid references public.payment_methods(id) on delete set null,
  reference text not null default '',
  receipt_path text not null default '',
  idempotency_key text not null,
  resolution text not null default '',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (customer_id, module_id, idempotency_key)
);

create table if not exists public.finance_wallet_accounts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete restrict,
  currency text not null default 'USD',
  bucket text not null check (bucket in ('recharged','promotional')),
  balance numeric(18,2) not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, currency, bucket)
);

create table if not exists public.finance_wallet_movements (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete restrict,
  account_id uuid not null references public.finance_wallet_accounts(id) on delete restrict,
  operation_id uuid not null unique references public.finance_operations(id) on delete restrict,
  amount_delta numeric(18,2) not null check (amount_delta <> 0),
  bucket text not null check (bucket in ('recharged','promotional')),
  currency text not null default 'USD',
  operation_type text not null,
  status text not null default 'completed',
  reason text not null default '',
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.finance_audit_log (
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  action text not null,
  record_id uuid,
  customer_id uuid references public.finance_customers(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  database_role text not null default current_user,
  kind text not null default '',
  status text not null default '',
  amount numeric(18,2) not null default 0,
  note text not null default '',
  created_at timestamptz not null default now()
);

insert into public.finance_modules(code,name,enabled,config)
values ('wallet','ANITRAX WALLET',true,jsonb_build_object('recharge_min',1,'recharge_max',100000000,'promo_max_percent',0,'promo_first',false,'max_pending_requests',1))
on conflict (code) do update set name=excluded.name, enabled=true, config=public.finance_modules.config || excluded.config, updated_at=now();

create index if not exists finance_operations_customer_idx on public.finance_operations(customer_id, created_at desc);
create index if not exists finance_requests_customer_idx on public.finance_requests(customer_id, created_at desc);
create index if not exists finance_wallet_movements_customer_idx on public.finance_wallet_movements(customer_id, created_at desc);
create index if not exists finance_audit_customer_idx on public.finance_audit_log(customer_id, created_at desc);

alter table public.finance_modules enable row level security;
alter table public.finance_customers enable row level security;
alter table public.finance_operations enable row level security;
alter table public.finance_requests enable row level security;
alter table public.finance_wallet_accounts enable row level security;
alter table public.finance_wallet_movements enable row level security;
alter table public.finance_audit_log enable row level security;
revoke all on public.finance_modules, public.finance_customers, public.finance_operations, public.finance_requests, public.finance_wallet_accounts, public.finance_wallet_movements, public.finance_audit_log from anon, authenticated;
grant select on public.finance_modules, public.finance_customers, public.finance_operations, public.finance_requests, public.finance_wallet_accounts, public.finance_wallet_movements, public.finance_audit_log to authenticated;

drop policy if exists finance_modules_read on public.finance_modules;
create policy finance_modules_read on public.finance_modules for select to authenticated using (code = 'wallet' or (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
drop policy if exists finance_customers_read on public.finance_customers;
create policy finance_customers_read on public.finance_customers for select to authenticated using (profile_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'::public.app_role)));
drop policy if exists finance_operations_read on public.finance_operations;
create policy finance_operations_read on public.finance_operations for select to authenticated using (exists (select 1 from public.finance_customers c where c.id = customer_id and (c.profile_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'::public.app_role)))));
drop policy if exists finance_requests_read on public.finance_requests;
create policy finance_requests_read on public.finance_requests for select to authenticated using (exists (select 1 from public.finance_customers c where c.id = customer_id and (c.profile_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'::public.app_role)))));
drop policy if exists finance_wallet_accounts_read on public.finance_wallet_accounts;
create policy finance_wallet_accounts_read on public.finance_wallet_accounts for select to authenticated using (exists (select 1 from public.finance_customers c where c.id = customer_id and (c.profile_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'::public.app_role)))));
drop policy if exists finance_wallet_movements_read on public.finance_wallet_movements;
create policy finance_wallet_movements_read on public.finance_wallet_movements for select to authenticated using (exists (select 1 from public.finance_customers c where c.id = customer_id and (c.profile_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin'::public.app_role)))));
drop policy if exists finance_audit_admin_read on public.finance_audit_log;
create policy finance_audit_admin_read on public.finance_audit_log for select to authenticated using ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

create or replace function public.wallet_customer(_profile uuid default auth.uid()) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_id uuid;
begin
  insert into public.finance_customers(profile_id) values (_profile) on conflict(profile_id) do update set profile_id=excluded.profile_id returning id into v_id;
  return v_id;
end;$$;

create or replace function public.wallet_config() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$ select config from public.finance_modules where code='wallet' limit 1; $$;

create or replace function public.wallet_overview() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_customer uuid := public.wallet_customer(); v_config jsonb := public.wallet_config(); v_recharged numeric:=0; v_promotional numeric:=0; v_movements jsonb; v_requests jsonb;
begin
  select coalesce(sum(balance) filter(where bucket='recharged'),0),coalesce(sum(balance) filter(where bucket='promotional'),0) into v_recharged,v_promotional from public.finance_wallet_accounts where customer_id=v_customer;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_movements from (select m.id,m.amount_delta,m.created_at,m.bucket,m.currency,m.operation_id,o.operation_type,m.status,m.reason,m.order_id,null::bigint as order_number from public.finance_wallet_movements m join public.finance_operations o on o.id=m.operation_id where m.customer_id=v_customer order by m.created_at desc limit 100) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_requests from (select r.id,r.status,r.created_at,r.reviewed_at,r.resolution,r.amount,r.currency,coalesce(pm.name,'') as method_name,r.reference,r.receipt_path from public.finance_requests r left join public.payment_methods pm on pm.id=r.method_id where r.customer_id=v_customer order by r.created_at desc limit 50) x;
  return jsonb_build_object('customer_id',v_customer,'enabled',coalesce((select enabled from public.finance_modules where code='wallet' limit 1),false),'config',v_config,'recharged',v_recharged,'promotional',v_promotional,'movements',v_movements,'requests',v_requests);
end;$$;

create or replace function public.wallet_quote(_currency text,_points integer,_use_real boolean,_use_promo boolean) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_customer uuid:=public.wallet_customer(); v_real numeric:=0; v_promo numeric:=0; v_total numeric:=0; v_due numeric:=0; v_config jsonb:=public.wallet_config();
begin
  select coalesce(sum(balance),0) into v_real from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='recharged';
  select coalesce(sum(balance),0) into v_promo from public.finance_wallet_accounts where customer_id=v_customer and currency=upper(_currency) and bucket='promotional';
  select coalesce(sum(case when upper(_currency)='USD' then coalesce(p.price_usd,0) else p.price_mxn end*c.quantity),0) into v_total from public.cart_items c join public.products p on p.id=c.product_id where c.user_id=auth.uid();
  v_due:=greatest(v_total-(case when _use_real then v_real else 0 end)-(case when _use_promo then v_promo else 0 end),0);
  return jsonb_build_object('points',jsonb_build_object('enabled',false,'balance',0,'requested',coalesce(_points,0),'discount',0,'currency',upper(_currency)),'wallet',jsonb_build_object('active',coalesce((select enabled from public.finance_modules where code='wallet' limit 1),false),'recharged_balance',v_real,'promotional_balance',v_promo,'recharged',case when _use_real then least(v_real,v_total) else 0 end,'promotional',case when _use_promo then least(v_promo,greatest(v_total-(case when _use_real then v_real else 0 end),0)) else 0 end,'due',v_due,'promo_max_percent',(v_config->>'promo_max_percent')::numeric));
end;$$;

create or replace function public.wallet_request_recharge(_amount numeric,_method uuid,_reference text,_receipt text,_key text) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_customer uuid:=public.wallet_customer(); v_module uuid; v_config jsonb:=public.wallet_config(); v_existing public.finance_requests; v_pending integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into v_module from public.finance_modules where code='wallet' and enabled limit 1; if v_module is null then raise exception 'wallet_disabled'; end if;
  if _amount <= 0 or _amount < (v_config->>'recharge_min')::numeric or _amount > (v_config->>'recharge_max')::numeric then raise exception 'invalid_recharge_amount'; end if;
  if nullif(btrim(coalesce(_reference,'')),'') is null or nullif(btrim(coalesce(_receipt,'')),'') is null then raise exception 'recharge_evidence_required'; end if;
  select count(*) into v_pending from public.finance_requests where customer_id=v_customer and module_id=v_module and status in ('pending','in_review'); if v_pending >= (v_config->>'max_pending_requests')::integer then raise exception 'too_many_pending_recharges'; end if;
  select * into v_existing from public.finance_requests where customer_id=v_customer and module_id=v_module and idempotency_key=_key limit 1; if found then return jsonb_build_object('id',v_existing.id,'status',v_existing.status,'reused',true); end if;
  if not exists(select 1 from public.payment_methods where id=_method and active and archived_at is null) then raise exception 'payment_method_unavailable'; end if;
  insert into public.finance_requests(customer_id,module_id,request_type,status,amount,currency,method_id,reference,receipt_path,idempotency_key) values(v_customer,v_module,'recharge','pending',_amount,'USD',_method,btrim(_reference),btrim(_receipt),_key) returning * into v_existing;
  insert into public.finance_audit_log(table_name,action,record_id,customer_id,actor_id,kind,status,amount,note) values('finance_requests','insert',v_existing.id,v_customer,auth.uid(),'recharge','pending',_amount,'Solicitud de recarga creada');
  return jsonb_build_object('id',v_existing.id,'status',v_existing.status,'reused',false);
end;$$;

create or replace function public.wallet_review_recharge(_request uuid,_approve boolean,_resolution text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_request public.finance_requests; v_module uuid; v_operation public.finance_operations; v_account public.finance_wallet_accounts; v_customer uuid;
begin
  if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin_required'; end if;
  select * into v_request from public.finance_requests where id=_request for update; if not found then raise exception 'request_not_found'; end if; if v_request.status not in ('pending','in_review') then raise exception 'request_already_reviewed'; end if;
  if not _approve and length(btrim(coalesce(_resolution,'')))<2 then raise exception 'rejection_reason_required'; end if;
  v_customer:=v_request.customer_id; select id into v_module from public.finance_modules where code='wallet' limit 1;
  if _approve then
    insert into public.finance_operations(customer_id,module_id,operation_type,status,amount,currency,actor_id,idempotency_key,reason) values(v_customer,v_module,'recharge','completed',v_request.amount,v_request.currency,auth.uid(),'recharge:'||v_request.id::text,'Recarga aprobada') returning * into v_operation;
    insert into public.finance_wallet_accounts(customer_id,currency,bucket,balance) values(v_customer,v_request.currency,'recharged',0) on conflict(customer_id,currency,bucket) do update set updated_at=now() returning * into v_account;
    update public.finance_wallet_accounts set balance=balance+v_request.amount,updated_at=now() where id=v_account.id;
    insert into public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta,bucket,currency,operation_type,reason) values(v_customer,v_account.id,v_operation.id,v_request.amount,'recharged',v_request.currency,'recharge','Recarga aprobada');
  end if;
  update public.finance_requests set status=case when _approve then 'completed' else 'rejected' end,resolution=left(coalesce(_resolution,''),1000),reviewed_by=auth.uid(),reviewed_at=now() where id=_request;
  insert into public.finance_audit_log(table_name,action,record_id,customer_id,actor_id,kind,status,amount,note) values('finance_requests','review',_request,v_customer,auth.uid(),'recharge',case when _approve then 'completed' else 'rejected' end,v_request.amount,left(coalesce(_resolution,''),1000));
  return true;
end;$$;

create or replace function public.wallet_adjust(_customer uuid,_bucket text,_delta numeric,_kind text,_reason text,_key text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_module uuid; v_account public.finance_wallet_accounts; v_operation public.finance_operations;
begin
  if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin_required'; end if; if _bucket not in ('recharged','promotional') or _delta=0 then raise exception 'invalid_wallet_adjustment'; end if;
  select id into v_module from public.finance_modules where code='wallet' limit 1;
  insert into public.finance_wallet_accounts(customer_id,currency,bucket,balance) values(_customer,'USD',_bucket,0) on conflict(customer_id,currency,bucket) do update set updated_at=now() returning * into v_account;
  if v_account.balance+_delta<0 then raise exception 'negative_wallet_balance'; end if;
  insert into public.finance_operations(customer_id,module_id,operation_type,status,amount,currency,actor_id,idempotency_key,reason) values(_customer,v_module,_kind,'completed',abs(_delta),'USD',auth.uid(),_key,_reason) on conflict(customer_id,module_id,idempotency_key) do nothing returning * into v_operation;
  if v_operation.id is null then return true; end if;
  update public.finance_wallet_accounts set balance=balance+_delta,updated_at=now() where id=v_account.id;
  insert into public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta,bucket,currency,operation_type,reason) values(_customer,v_account.id,v_operation.id,_delta,_bucket,'USD',_kind,_reason);
  insert into public.finance_audit_log(table_name,action,record_id,customer_id,actor_id,kind,status,amount,note) values('finance_wallet_movements','insert',v_operation.id,_customer,auth.uid(),_kind,'completed',abs(_delta),_reason);
  return true;
end;$$;

create or replace function public.wallet_save_config(_config jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin_required'; end if;
  if (_config->>'recharge_min')::numeric <= 0 or (_config->>'recharge_max')::numeric < (_config->>'recharge_min')::numeric or (_config->>'promo_max_percent')::numeric < 0 or (_config->>'promo_max_percent')::numeric > 100 or (_config->>'max_pending_requests')::integer < 1 then raise exception 'invalid_wallet_config'; end if;
  update public.finance_modules set config=_config,updated_at=now() where code='wallet';
end;$$;

create or replace function public.wallet_admin_overview() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_config jsonb:=public.wallet_config(); v_customers jsonb; v_movements jsonb; v_requests jsonb; v_audit jsonb; v_recharged numeric; v_promotional numeric; v_pending numeric;
begin
  if not public.has_role(auth.uid(),'admin'::public.app_role) then raise exception 'admin_required'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',c.profile_id,'username',coalesce(p.username,''),'customer_code',coalesce(p.customer_code,''),'recharged',coalesce((select sum(balance) from public.finance_wallet_accounts a where a.customer_id=c.id and a.bucket='recharged'),0),'promotional',coalesce((select sum(balance) from public.finance_wallet_accounts a where a.customer_id=c.id and a.bucket='promotional'),0))),'[]'::jsonb) into v_customers from public.finance_customers c join public.profiles p on p.id=c.profile_id limit 1000;
  select coalesce(sum(balance) filter(where bucket='recharged'),0),coalesce(sum(balance) filter(where bucket='promotional'),0) into v_recharged,v_promotional from public.finance_wallet_accounts;
  select count(*) into v_pending from public.finance_requests where status in ('pending','in_review');
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_requests from (select r.id,r.customer_id,r.status,r.created_at,r.reviewed_at,r.resolution,r.amount,r.currency,coalesce(pm.name,'') as method_name,r.reference,r.receipt_path from public.finance_requests r left join public.payment_methods pm on pm.id=r.method_id order by r.created_at desc limit 200) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_movements from (select m.id,m.customer_id,m.amount_delta,m.created_at,m.bucket,m.currency,m.operation_id,o.operation_type,m.status,m.reason,m.order_id,null::bigint as order_number from public.finance_wallet_movements m join public.finance_operations o on o.id=m.operation_id order by m.created_at desc limit 200) x;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]'::jsonb) into v_audit from (select id,created_at,table_name,action,record_id,customer_id,actor_id::text as actor,database_role,kind,status,amount::text,note from public.finance_audit_log order by created_at desc limit 200) x;
  return jsonb_build_object('config',v_config,'customers',v_customers,'movements',v_movements,'requests',v_requests,'audit',v_audit,'stats',jsonb_build_object('recharged',v_recharged,'promotional',v_promotional,'pending',v_pending));
end;$$;

revoke all on function public.wallet_customer(uuid),public.wallet_config(),public.wallet_overview(),public.wallet_quote(text,integer,boolean,boolean),public.wallet_request_recharge(numeric,uuid,text,text,text),public.wallet_review_recharge(uuid,boolean,text),public.wallet_adjust(uuid,text,numeric,text,text,text),public.wallet_save_config(jsonb),public.wallet_admin_overview() from public,anon;
grant execute on function public.wallet_customer(uuid),public.wallet_config(),public.wallet_overview(),public.wallet_quote(text,integer,boolean,boolean),public.wallet_request_recharge(numeric,uuid,text,text,text),public.wallet_review_recharge(uuid,boolean,text),public.wallet_adjust(uuid,text,numeric,text,text,text),public.wallet_save_config(jsonb),public.wallet_admin_overview() to authenticated;

notify pgrst,'reload schema';

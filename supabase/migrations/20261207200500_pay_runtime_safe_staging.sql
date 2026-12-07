-- ANITRAX PAY runtime foundation for staging only.
-- Safe mode: PAY remains disabled and no real credit or money may be generated.

insert into public.finance_modules(code,name,enabled,config) values ('pay','ANITRAX PAY',false,'{"rollout":"manual_approval","automatic_credit":false,"parameters_status":"pending_legal","real_credit_enabled":false,"real_money_enabled":false,"pilot_mode":"staging_fictional_data_only"}'::jsonb) on conflict(code) do update set enabled=false, config=public.finance_modules.config || excluded.config, updated_at=now();

create table if not exists public.finance_pay_tier_rules (
  code text primary key check (code in ('nuevo','verificado','confiable','elite')),
  name text not null,
  criteria jsonb not null default '{}'::jsonb,
  max_credit_mxn numeric check (max_credit_mxn is null or max_credit_mxn >= 0),
  enabled boolean not null default false,
  approval_status text not null default 'pending' check (approval_status in ('draft','pending','approved','archived')),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.finance_pay_tier_rules(code,name,criteria,max_credit_mxn,enabled,approval_status)
values ('nuevo','Nuevo','{}',0,false,'pending'),('verificado','Verificado','{}',null,false,'pending'),('confiable','Confiable','{}',null,false,'pending'),('elite','Élite','{}',null,false,'pending')
on conflict (code) do nothing;

create table if not exists public.finance_pay_accounts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete cascade,
  currency text not null default 'MXN',
  tier text not null default 'nuevo',
  status text not null default 'pending',
  credit_limit numeric not null default 0 check (credit_limit >= 0),
  credit_used numeric not null default 0 check (credit_used >= 0),
  capital_pending_mxn numeric not null default 0 check (capital_pending_mxn >= 0),
  interest_pending_mxn numeric not null default 0 check (interest_pending_mxn >= 0),
  temporary_limit_reduction_mxn numeric not null default 0 check (temporary_limit_reduction_mxn >= 0),
  evaluation_status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_id, currency)
);

create table if not exists public.finance_pay_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  config jsonb not null default '{}'::jsonb,
  enabled boolean not null default false,
  customer_id uuid references public.finance_customers(id) on delete cascade,
  currency text not null default 'MXN',
  status text not null default 'catalog',
  terms_version text not null default 'pilot-v1',
  principal_mxn numeric not null default 0 check (principal_mxn >= 0),
  interest_mxn numeric not null default 0 check (interest_mxn >= 0),
  total_mxn numeric not null default 0 check (total_mxn >= 0),
  initial_payment_mxn numeric not null default 0 check (initial_payment_mxn >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists finance_pay_plans_catalog_code_idx
  on public.finance_pay_plans(code) where customer_id is null;
create index if not exists finance_pay_plans_customer_idx
  on public.finance_pay_plans(customer_id, created_at desc);

create table if not exists public.finance_pay_installments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id) on delete cascade,
  account_id uuid not null references public.finance_pay_accounts(id) on delete cascade,
  plan_id uuid references public.finance_pay_plans(id) on delete set null,
  installment_number integer not null check (installment_number > 0),
  amount numeric not null default 0 check (amount >= 0),
  principal_amount_mxn numeric not null default 0 check (principal_amount_mxn >= 0),
  interest_amount_mxn numeric not null default 0 check (interest_amount_mxn >= 0),
  due_at timestamptz,
  status text not null default 'pending',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (plan_id, installment_number)
);
create index if not exists finance_pay_installments_customer_idx
  on public.finance_pay_installments(customer_id, due_at, installment_number);

create or replace view public.finance_pay_tiers as
select code, name, criteria, max_credit_mxn, enabled, approval_status, version, created_at, updated_at
from public.finance_pay_tier_rules;

alter table public.finance_pay_accounts enable row level security;
alter table public.finance_pay_plans enable row level security;
alter table public.finance_pay_installments enable row level security;

revoke all on public.finance_pay_accounts from anon, authenticated;
revoke all on public.finance_pay_plans from anon, authenticated;
revoke all on public.finance_pay_installments from anon, authenticated;
grant select on public.finance_pay_accounts, public.finance_pay_plans, public.finance_pay_installments to authenticated;

drop policy if exists finance_pay_accounts_owner_read on public.finance_pay_accounts;
create policy finance_pay_accounts_owner_read on public.finance_pay_accounts
  for select to authenticated using (exists (select 1 from public.finance_customers c where c.id = customer_id and c.profile_id = auth.uid()));
drop policy if exists finance_pay_accounts_admin_read on public.finance_pay_accounts;
create policy finance_pay_accounts_admin_read on public.finance_pay_accounts
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_plans_owner_read on public.finance_pay_plans;
create policy finance_pay_plans_owner_read on public.finance_pay_plans
  for select to authenticated using (
    customer_id is null or exists (select 1 from public.finance_customers c where c.id = customer_id and c.profile_id = auth.uid())
  );
drop policy if exists finance_pay_plans_admin_read on public.finance_pay_plans;
create policy finance_pay_plans_admin_read on public.finance_pay_plans
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_installments_owner_read on public.finance_pay_installments;
create policy finance_pay_installments_owner_read on public.finance_pay_installments
  for select to authenticated using (exists (select 1 from public.finance_customers c where c.id = customer_id and c.profile_id = auth.uid()));
drop policy if exists finance_pay_installments_admin_read on public.finance_pay_installments;
create policy finance_pay_installments_admin_read on public.finance_pay_installments
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role));

create or replace function public.pay_assert_operational()
returns void language plpgsql security definer set search_path = public
as $$
declare v_config jsonb;
begin
  select config into v_config from public.finance_modules where code = 'pay';
  if not coalesce((select enabled from public.finance_modules where code = 'pay'), false) then
    raise exception 'ANITRAX PAY está desactivado; no se generan créditos ni cobros';
  end if;
  if coalesce(v_config->>'parameters_status', '') <> 'approved' then
    raise exception 'ANITRAX PAY está en modo manual; los parámetros financieros aún no están aprobados';
  end if;
  if coalesce((v_config->>'real_credit_enabled')::boolean, false) is not true
     or coalesce((v_config->>'real_money_enabled')::boolean, false) is not true then
    raise exception 'ANITRAX PAY no tiene habilitado el crédito o dinero real';
  end if;
end;
$$;

create or replace function public.pay_request_credit(_idempotency_key text, _details jsonb)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_customer uuid; v_module uuid; v_existing uuid;
begin
  perform public.pay_assert_operational();
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  select id into v_customer from public.finance_customers where profile_id = auth.uid();
  if v_customer is null then raise exception 'pay_customer_not_found'; end if;
  select r.id into v_existing from public.finance_requests r join public.finance_modules m on m.id = r.module_id where r.customer_id = v_customer and m.code = 'pay' and r.idempotency_key = _idempotency_key limit 1;
  if v_existing is not null then return jsonb_build_object('request_id', v_existing, 'idempotent', true); end if;
  select id into v_module from public.finance_modules where code = 'pay';
  insert into public.finance_requests(customer_id,module_id,request_type,status,amount,currency,idempotency_key,resolution)
  values(v_customer,v_module,'credit_line','pending',greatest(coalesce((_details->>'requested_limit')::numeric,0),0),'MXN',_idempotency_key,coalesce(_details,'{}')::text)
  returning id into v_existing;
  return jsonb_build_object('request_id',v_existing,'status','pending','idempotent',false);
end;
$$;

create or replace function public.pay_request_plan(_plan_code text, _principal numeric, _initial_payment numeric, _idempotency_key text, _details jsonb)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_customer uuid; v_module uuid; v_existing uuid; v_plan uuid;
begin
  perform public.pay_assert_operational();
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if _principal <= 0 or _initial_payment < 0 or _initial_payment > _principal then raise exception 'invalid_pay_amounts'; end if;
  select id into v_customer from public.finance_customers where profile_id = auth.uid();
  if v_customer is null then raise exception 'pay_customer_not_found'; end if;
  select r.id into v_existing from public.finance_requests r join public.finance_modules m on m.id = r.module_id where r.customer_id = v_customer and m.code = 'pay' and r.idempotency_key = _idempotency_key limit 1;
  if v_existing is not null then return jsonb_build_object('request_id',v_existing,'idempotent',true); end if;
  select id into v_plan from public.finance_pay_plans where code = _plan_code and customer_id is null and enabled = true limit 1;
  if v_plan is null then raise exception 'pay_plan_unavailable'; end if;
  select id into v_module from public.finance_modules where code = 'pay';
  insert into public.finance_requests(customer_id,module_id,request_type,status,amount,currency,idempotency_key,resolution)
  values(v_customer,v_module,'financed_plan','pending',_principal,'MXN',_idempotency_key,jsonb_build_object('plan_code',_plan_code,'initial_payment',_initial_payment,'details',coalesce(_details,'{}'))::text)
  returning id into v_existing;
  return jsonb_build_object('request_id',v_existing,'status','pending','idempotent',false);
end;
$$;

create or replace function public.pay_review_request(_request uuid, _approve boolean, _resolution text)
returns jsonb language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then raise exception 'admin_required'; end if;
  perform public.pay_assert_operational();
  update public.finance_requests set status = case when _approve then 'approved' else 'rejected' end,
    resolution = coalesce(_resolution,''), reviewed_by = auth.uid(), reviewed_at = now()
  where id = _request and module_id = (select id from public.finance_modules where code = 'pay');
  if not found then raise exception 'pay_request_not_found'; end if;
  return jsonb_build_object('request_id',_request,'status',case when _approve then 'approved' else 'rejected' end);
end;
$$;

create or replace function public.pay_set_credit_limit(_customer uuid, _limit numeric, _tier text, _suspended boolean)
returns jsonb language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then raise exception 'admin_required'; end if;
  perform public.pay_assert_operational();
  insert into public.finance_pay_accounts(customer_id,currency,tier,status,credit_limit)
  values(_customer,'MXN',_tier,case when _suspended then 'blocked' else 'approved' end,_limit)
  on conflict (customer_id,currency) do update set tier=excluded.tier,status=excluded.status,credit_limit=excluded.credit_limit,updated_at=now();
  return jsonb_build_object('customer_id',_customer,'credit_limit',_limit,'tier',_tier);
end;
$$;

create or replace function public.pay_record_payment(_installment uuid, _reference text)
returns jsonb language plpgsql security definer set search_path = public
as $$
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then raise exception 'admin_required'; end if;
  perform public.pay_assert_operational();
  update public.finance_pay_installments set status='paid', paid_at=now() where id=_installment and status <> 'paid';
  if not found then raise exception 'pay_installment_not_found_or_paid'; end if;
  return jsonb_build_object('installment_id',_installment,'status','paid','reference',_reference);
end;
$$;

revoke all on function public.pay_assert_operational() from public, anon, authenticated;
revoke all on function public.pay_request_credit(text, jsonb) from public, anon;
revoke all on function public.pay_request_plan(text, numeric, numeric, text, jsonb) from public, anon;
revoke all on function public.pay_review_request(uuid, boolean, text) from public, anon;
revoke all on function public.pay_set_credit_limit(uuid, numeric, text, boolean) from public, anon;
revoke all on function public.pay_record_payment(uuid, text) from public, anon;
grant execute on function public.pay_request_credit(text, jsonb), public.pay_request_plan(text, numeric, numeric, text, jsonb), public.pay_review_request(uuid, boolean, text), public.pay_set_credit_limit(uuid, numeric, text, boolean), public.pay_record_payment(uuid, text) to authenticated;

update public.finance_modules
set enabled = false,
    config = coalesce(config,'{}'::jsonb) || jsonb_build_object('rollout','manual_approval','automatic_credit',false,'parameters_status','pending_legal','real_credit_enabled',false,'real_money_enabled',false),
    updated_at = now()
where code = 'pay';

notify pgrst, 'reload schema';

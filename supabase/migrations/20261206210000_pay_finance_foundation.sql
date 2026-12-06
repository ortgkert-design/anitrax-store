-- ANITRAX PAY foundation. Staging only; PAY remains disabled until parameters are approved.

update public.finance_modules
set enabled = false,
    config = coalesce(config, '{}'::jsonb) || jsonb_build_object(
      'rollout', 'manual_approval',
      'automatic_credit', false,
      'parameters_status', 'pending_approval'
    ),
    updated_at = now()
where code = 'pay';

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

insert into public.finance_pay_tier_rules(code, name, criteria, max_credit_mxn, enabled, approval_status)
values
  ('nuevo', 'Nuevo', '{}'::jsonb, null, false, 'pending'),
  ('verificado', 'Verificado', '{}'::jsonb, null, false, 'pending'),
  ('confiable', 'Confiable', '{}'::jsonb, null, false, 'pending'),
  ('elite', 'Élite', '{}'::jsonb, null, false, 'pending')
on conflict (code) do nothing;

create table if not exists public.finance_pay_evaluations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id),
  tier_code text references public.finance_pay_tier_rules(code),
  eligible boolean not null default false,
  initial_limit_mxn numeric not null default 0 check (initial_limit_mxn >= 0),
  credit_available_mxn numeric not null default 0 check (credit_available_mxn >= 0),
  metrics jsonb not null default '{}'::jsonb,
  rules_version integer not null default 1 check (rules_version > 0),
  evaluated_at timestamptz not null default now()
);
create index if not exists finance_pay_evaluations_customer_idx on public.finance_pay_evaluations(customer_id, evaluated_at desc);

create table if not exists public.finance_pay_delinquencies (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id),
  account_id uuid not null references public.finance_pay_accounts(id),
  installment_id uuid references public.finance_pay_installments(id),
  status text not null default 'open' check (status in ('open','resolved')),
  overdue_days integer not null default 0 check (overdue_days >= 0),
  pending_balance_mxn numeric not null default 0 check (pending_balance_mxn >= 0),
  proposed_restructure_id uuid,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists finance_pay_delinquencies_customer_idx on public.finance_pay_delinquencies(customer_id, status, created_at desc);

create table if not exists public.finance_pay_statements (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id),
  account_id uuid not null references public.finance_pay_accounts(id),
  period_start date not null,
  period_end date not null,
  cut_off_at timestamptz not null,
  due_at timestamptz,
  purchases_total_mxn numeric not null default 0 check (purchases_total_mxn >= 0),
  principal_pending_mxn numeric not null default 0 check (principal_pending_mxn >= 0),
  interest_total_mxn numeric not null default 0 check (interest_total_mxn >= 0),
  payments_total_mxn numeric not null default 0 check (payments_total_mxn >= 0),
  total_due_mxn numeric not null default 0 check (total_due_mxn >= 0),
  status text not null default 'prepared' check (status in ('prepared','issued','paid','overdue','cancelled')),
  created_at timestamptz not null default now(),
  unique (account_id, period_start, period_end),
  check (period_end >= period_start)
);
create index if not exists finance_pay_statements_customer_idx on public.finance_pay_statements(customer_id, period_end desc);

create table if not exists public.finance_pay_restructures (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id),
  account_id uuid not null references public.finance_pay_accounts(id),
  plan_id uuid references public.finance_pay_plans(id),
  status text not null default 'proposed' check (status in ('proposed','accepted','rejected','expired','completed')),
  principal_pending_mxn numeric not null default 0 check (principal_pending_mxn >= 0),
  additional_interest_mxn numeric not null default 0 check (additional_interest_mxn >= 0),
  total_due_mxn numeric not null default 0 check (total_due_mxn >= 0),
  terms jsonb not null default '{}'::jsonb,
  idempotency_key text not null,
  proposed_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id),
  unique (customer_id, idempotency_key)
);
create index if not exists finance_pay_restructures_customer_idx on public.finance_pay_restructures(customer_id, proposed_at desc);

create table if not exists public.finance_pay_payment_allocations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.finance_customers(id),
  installment_id uuid not null references public.finance_pay_installments(id),
  operation_id uuid not null references public.finance_operations(id),
  amount_mxn numeric not null check (amount_mxn > 0),
  principal_amount_mxn numeric not null default 0 check (principal_amount_mxn >= 0),
  interest_amount_mxn numeric not null default 0 check (interest_amount_mxn >= 0),
  created_at timestamptz not null default now(),
  check (principal_amount_mxn + interest_amount_mxn = amount_mxn)
);
create index if not exists finance_pay_allocations_customer_idx on public.finance_pay_payment_allocations(customer_id, created_at desc);

alter table public.finance_pay_accounts add column if not exists capital_pending_mxn numeric not null default 0 check (capital_pending_mxn >= 0);
alter table public.finance_pay_accounts add column if not exists interest_pending_mxn numeric not null default 0 check (interest_pending_mxn >= 0);
alter table public.finance_pay_accounts add column if not exists temporary_limit_reduction_mxn numeric not null default 0 check (temporary_limit_reduction_mxn >= 0);
alter table public.finance_pay_accounts add column if not exists evaluation_status text not null default 'pending' check (evaluation_status in ('pending','eligible','ineligible','blocked'));
alter table public.finance_pay_accounts add column if not exists last_evaluated_at timestamptz;

alter table public.finance_pay_delinquencies enable row level security;
alter table public.finance_pay_evaluations enable row level security;
alter table public.finance_pay_statements enable row level security;
alter table public.finance_pay_restructures enable row level security;
alter table public.finance_pay_payment_allocations enable row level security;
alter table public.finance_pay_tier_rules enable row level security;

revoke all on public.finance_pay_tier_rules from anon, authenticated;
revoke all on public.finance_pay_evaluations from anon, authenticated;
revoke all on public.finance_pay_delinquencies from anon, authenticated;
revoke all on public.finance_pay_statements from anon, authenticated;
revoke all on public.finance_pay_restructures from anon, authenticated;
revoke all on public.finance_pay_payment_allocations from anon, authenticated;
grant select on public.finance_pay_tier_rules to authenticated;
grant select on public.finance_pay_evaluations to authenticated;
grant select on public.finance_pay_delinquencies to authenticated;
grant select on public.finance_pay_statements to authenticated;
grant select on public.finance_pay_restructures to authenticated;
grant select on public.finance_pay_payment_allocations to authenticated;

drop policy if exists finance_pay_tier_rules_admin_read on public.finance_pay_tier_rules;
create policy finance_pay_tier_rules_admin_read on public.finance_pay_tier_rules for select to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_evaluations_owner_read on public.finance_pay_evaluations;
create policy finance_pay_evaluations_owner_read on public.finance_pay_evaluations for select to authenticated using (public.finance_can_read(customer_id));

drop policy if exists finance_pay_delinquencies_owner_read on public.finance_pay_delinquencies;
create policy finance_pay_delinquencies_owner_read on public.finance_pay_delinquencies for select to authenticated using (public.finance_can_read(customer_id));

drop policy if exists finance_pay_statements_owner_read on public.finance_pay_statements;
create policy finance_pay_statements_owner_read on public.finance_pay_statements for select to authenticated using (public.finance_can_read(customer_id));

drop policy if exists finance_pay_restructures_owner_read on public.finance_pay_restructures;
create policy finance_pay_restructures_owner_read on public.finance_pay_restructures for select to authenticated using (public.finance_can_read(customer_id));

drop policy if exists finance_pay_payment_allocations_owner_read on public.finance_pay_payment_allocations;
create policy finance_pay_payment_allocations_owner_read on public.finance_pay_payment_allocations for select to authenticated using (public.finance_can_read(customer_id));

-- Restrict direct RPC exposure. Server functions still call these as authenticated users.
revoke execute on function public.pay_overview() from public, anon;
revoke execute on function public.pay_admin_overview() from public, anon;
revoke execute on function public.pay_request_credit(text, jsonb) from public, anon;
revoke execute on function public.pay_request_plan(text, numeric, numeric, text, jsonb) from public, anon;
revoke execute on function public.pay_review_request(uuid, boolean, text) from public, anon;
revoke execute on function public.pay_set_credit_limit(uuid, numeric, text, boolean) from public, anon;
revoke execute on function public.pay_record_payment(uuid, text) from public, anon;

grant execute on function public.pay_overview() to authenticated;
grant execute on function public.pay_admin_overview() to authenticated;
grant execute on function public.pay_request_credit(text, jsonb) to authenticated;
grant execute on function public.pay_request_plan(text, numeric, numeric, text, jsonb) to authenticated;
grant execute on function public.pay_review_request(uuid, boolean, text) to authenticated;
grant execute on function public.pay_set_credit_limit(uuid, numeric, text, boolean) to authenticated;
grant execute on function public.pay_record_payment(uuid, text) to authenticated;

notify pgrst, 'reload schema';

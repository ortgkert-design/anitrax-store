-- PAY pilot parameters for staging only. Pending legal/financial approval.
create table if not exists public.finance_pay_pilot_config (
  code text primary key,
  config jsonb not null default '{}'::jsonb,
  approval_status text not null default 'pending_legal' check (approval_status in ('draft','pending_legal','approved','archived')),
  updated_at timestamptz not null default now()
);

alter table public.finance_pay_pilot_config enable row level security;
revoke all on public.finance_pay_pilot_config from anon, authenticated;
grant select on public.finance_pay_pilot_config to authenticated;
drop policy if exists finance_pay_pilot_config_admin_read on public.finance_pay_pilot_config;
create policy finance_pay_pilot_config_admin_read on public.finance_pay_pilot_config
  for select to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role));

insert into public.finance_pay_pilot_config(code, config, approval_status)
values ('pilot', '{"currency":"MXN","minimum_customer_age":16,"minor_requires_guardian":true,"guardian_verification":["government_id","video"],"tiers":{"nuevo":0,"verificado":600,"confiable":1200,"elite":2500},"initial_limit_mxn":0,"ordinary_interest":{"amount_mxn":15,"period":"weekly","charged_once":"first_payment"},"restructure_interest_mxn":0,"opening_fee_mxn":0,"late_fee":{"amount_mxn":15,"period":"weekly_per_installment","max_weeks_per_installment":4,"max_mxn_per_installment":60},"weekly_terms_weeks":[2,3,4],"weekly_terms_more_allowed_by_plan":true,"monthly_terms_months":[1,2,3],"minimum_initial_payment_mxn":null,"statement_cutoff_day":null,"statement_due_day":null,"additional_credit_requires_admin_approval":true,"delinquency_blocks_new_financing":true,"reactivation_requires_regularization":true,"payment_method":null,"admin_email":null,"charges_operational":false,"legal_review_required":true,"mode":"staging_fictional_data_only","real_credit_enabled":false,"real_money_enabled":false}'::jsonb, 'pending_legal')
on conflict (code) do update set config = excluded.config, approval_status = 'pending_legal', updated_at = now();

update public.finance_modules
set enabled = false,
    config = coalesce(config, '{}'::jsonb) || '{"parameters_status":"pending_legal","real_credit_enabled":false,"real_money_enabled":false,"automatic_credit":false,"minor_requires_guardian":true,"minimum_customer_age":16}'::jsonb,
    updated_at = now()
where code = 'pay';

notify pgrst, 'reload schema';

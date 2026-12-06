-- PAY pilot parameters. Staging fictional-data mode only; no real credit or money.
create table if not exists public.finance_pay_pilot_config (
  code text primary key,
  config jsonb not null default '{}'::jsonb,
  approval_status text not null default 'pending_legal' check (approval_status in ('draft','pending_legal','approved','archived')),
  updated_at timestamptz not null default now()
);

insert into public.finance_pay_pilot_config(code, config, approval_status)
values ('pilot', '{"currency":"MXN","minimum_customer_age":18,"tiers":{"nuevo":0,"verificado":600,"confiable":1200,"elite":2500},"interest_rate_percent":0,"restructure_interest_rate_percent":0,"opening_fee_mxn":0,"late_fee_mxn":0,"statement_cutoff_day":25,"statement_due_day":5,"weekly_terms_weeks":[2,3,4],"monthly_terms_months":[1,2,3],"delinquency_blocks_new_financing_from_day":1,"delinquency_review_reduction_from_day":7,"delinquency_blocks_new_requests_from_day":15,"proposed_ordinary_line_charge_mxn":15,"proposed_ordinary_line_charge_period":"weekly","proposed_late_charge_mxn":15,"proposed_late_charge_period":"weekly_per_installment","proposed_late_charge_max_weeks_per_installment":4,"proposed_late_charge_max_mxn_per_installment":60,"charges_operational":false,"legal_review_required":true,"mode":"staging_fictional_data_only","real_credit_enabled":false,"real_money_enabled":false}'::jsonb, 'pending_legal')
on conflict (code) do update set config=excluded.config, approval_status='pending_legal', updated_at=now();

update public.finance_pay_tier_rules t
set max_credit_mxn = v.max_credit_mxn, enabled = false, approval_status = 'pending', updated_at = now()
from (values ('nuevo',0::numeric),('verificado',600::numeric),('confiable',1200::numeric),('elite',2500::numeric)) v(code,max_credit_mxn)
where t.code=v.code;

insert into public.finance_pay_plans(code,name,config,enabled,customer_id,currency,status,terms_version)
select v.code,v.name,v.config,false,null,'MXN','catalog','pilot-v1'
from (values
 ('weekly_2','Semanal · 2 semanas','{"frequency":"weekly","weeks":2,"interest_rate_percent":0,"opening_fee_mxn":0}'::jsonb),
 ('weekly_3','Semanal · 3 semanas','{"frequency":"weekly","weeks":3,"interest_rate_percent":0,"opening_fee_mxn":0}'::jsonb),
 ('weekly_4','Semanal · 4 semanas','{"frequency":"weekly","weeks":4,"interest_rate_percent":0,"opening_fee_mxn":0}'::jsonb),
 ('monthly_1','Mensual · 1 mes','{"frequency":"monthly","months":1,"interest_rate_percent":0,"opening_fee_mxn":0}'::jsonb),
 ('monthly_2','Mensual · 2 meses','{"frequency":"monthly","months":2,"interest_rate_percent":0,"opening_fee_mxn":0}'::jsonb),
 ('monthly_3','Mensual · 3 meses','{"frequency":"monthly","months":3,"interest_rate_percent":0,"opening_fee_mxn":0}'::jsonb)
) v(code,name,config)
where not exists(select 1 from public.finance_pay_plans p where p.code=v.code and p.customer_id is null);

-- Legacy catalog plans remain unavailable until the pilot passes legal and financial review.
update public.finance_pay_plans set enabled=false where customer_id is null;

update public.finance_modules set config=coalesce(config,'{}'::jsonb)||'{"rollout":"manual_approval","automatic_credit":false,"transfers":false,"withdrawals":false,"parameters_status":"pending_legal","pilot_mode":"staging_fictional_data_only","real_credit_enabled":false,"real_money_enabled":false}'::jsonb,updated_at=now() where code='pay';

alter table public.finance_pay_pilot_config enable row level security;
revoke all on public.finance_pay_pilot_config from anon,authenticated;
grant select on public.finance_pay_pilot_config to authenticated;
drop policy if exists finance_pay_pilot_config_admin_read on public.finance_pay_pilot_config;
create policy finance_pay_pilot_config_admin_read on public.finance_pay_pilot_config for select to authenticated using(public.has_role(auth.uid(),'admin'::public.app_role));
notify pgrst,'reload schema';

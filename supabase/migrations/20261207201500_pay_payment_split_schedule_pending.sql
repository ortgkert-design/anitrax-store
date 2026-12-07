-- PAY financing split and per-purchase schedule. Pending approval; staging only.
update public.finance_pay_pilot_config
set config = config || '{"minimum_initial_payment_percent":50,"financed_percent":50,"cutoff_mode":"per_purchase_at_financing_authorization","weekly_schedule":{"interval_days":7},"monthly_schedule":{"interval_days":30},"schedule_generated_on":"financing_approval"}'::jsonb,
    approval_status = 'pending_legal',
    updated_at = now()
where code = 'pilot';

update public.finance_modules
set enabled = false,
    config = coalesce(config, '{}'::jsonb) || '{"parameters_status":"pending_legal","real_credit_enabled":false,"real_money_enabled":false,"automatic_credit":false}'::jsonb,
    updated_at = now()
where code = 'pay';

notify pgrst, 'reload schema';

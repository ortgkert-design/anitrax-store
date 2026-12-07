-- PAY payment methods for staging only. Existing checkout methods remain untouched.
update public.finance_pay_pilot_config
set config = config || '{"payment_method":["zelle","bank_transfer"],"payment_reference_policy":{"required":true,"unique_per_customer":true,"generated_at":"financing_authorization"},"admin_email":"emautjjr@gmail.com"}'::jsonb,
    approval_status = 'pending_legal',
    updated_at = now()
where code = 'pilot';

insert into public.payment_methods(name, slug, description, instructions, receiving_details, message, scope, supported_currencies, sort_order, active)
values
  ('Zelle · PAY','pay-zelle','Pago de financiamiento ANITRAX PAY por Zelle','La administración proporcionará una referencia única por cliente y confirmará la recepción efectiva.','Datos de Zelle pendientes de completar.','Enviar comprobante y referencia al correo administrativo.','pay',array['MXN']::text[],10,false),
  ('Transferencia bancaria · PAY','pay-bank-transfer','Pago de financiamiento ANITRAX PAY por transferencia bancaria','La administración proporcionará una referencia única por cliente y los datos bancarios vigentes.','Datos bancarios pendientes de completar.','Enviar comprobante y referencia al correo administrativo.','pay',array['MXN']::text[],20,false)
on conflict (slug) do update set name=excluded.name, description=excluded.description, instructions=excluded.instructions, receiving_details=excluded.receiving_details, message=excluded.message, scope='pay', active=false;

update public.finance_modules
set enabled = false,
    config = coalesce(config, '{}'::jsonb) || '{"parameters_status":"pending_legal","real_credit_enabled":false,"real_money_enabled":false,"automatic_credit":false,"payment_methods":["zelle","bank_transfer"],"payment_reference_unique_per_customer":true,"admin_email":"emautjjr@gmail.com"}'::jsonb,
    updated_at = now()
where code = 'pay';

notify pgrst, 'reload schema';

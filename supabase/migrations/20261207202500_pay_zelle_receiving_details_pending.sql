-- PAY-only Zelle receiving details. Checkout's existing Zelle method is unchanged.
update public.payment_methods
set receiving_details = E'Nombre: Francisco Tapia\nZelle: 7282313136\nSolo USA',
    instructions = 'Envía el importe indicado usando estos datos de Zelle. La administración asignará una referencia única por cliente.',
    message = 'Manda captura del pago para confirmar tu pedido. Contacto: emautjjr@gmail.com',
    active = false
where slug = 'pay-zelle' and scope = 'pay';

update public.finance_pay_pilot_config
set config = config || '{"zelle_receiving":{"name":"Francisco Tapia","zelle":"7282313136","country":"USA","receipt_required":true}}'::jsonb,
    approval_status = 'pending_legal',
    updated_at = now()
where code = 'pilot';

notify pgrst, 'reload schema';

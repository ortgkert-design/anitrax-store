-- ANITRAX: user-provided Zelle payment method.
-- Manual confirmation only; no automatic charge or provider integration.

insert into public.payment_methods (
  name,
  slug,
  description,
  instructions,
  receiving_details,
  message,
  scope,
  supported_currencies,
  sort_order,
  active,
  archived_at
)
values (
  'Zelle',
  'zelle',
  'Pago manual por Zelle. Solo disponible para pagos enviados desde Estados Unidos.',
  E'💸✨ MÉTODO DE PAGO - ZELLE ✨💸\n🇺🇸 SOLO USA 🇺🇸\n\nEnvía el importe exacto de tu pedido y después sube la captura o comprobante desde Mis compras. El pedido se procesará después de que administración confirme la recepción efectiva del pago.',
  E'Nombre: Francisco Tapia\nZelle: 7282313136',
  E'✅ Manda captura del pago para confirmar tu pedido\n📩 ¡Te atiendo al instante!',
  'store',
  array['USD']::text[],
  10,
  true,
  null
)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  instructions = excluded.instructions,
  receiving_details = excluded.receiving_details,
  message = excluded.message,
  scope = excluded.scope,
  supported_currencies = excluded.supported_currencies,
  sort_order = excluded.sort_order,
  active = excluded.active,
  archived_at = excluded.archived_at;

notify pgrst, 'reload schema';

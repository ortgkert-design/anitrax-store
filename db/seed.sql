-- ANITRAX STORE — datos iniciales que no llegan con un remix
--
-- Un remix trae el código y la estructura de tablas, pero las tablas llegan
-- vacías y los disparadores de auth.users ausentes. Este archivo devuelve la
-- tienda a un estado funcional: ajustes, 4 categorías, 10 productos con los
-- precios MXN de la copia guardada del catálogo, los 4 métodos de pago
-- (desactivados y sin datos reales) y los módulos FINANCE.
--
-- Los métodos de pago siguen desactivados porque faltan los datos de
-- recepción del propietario. PAY y TRUST siguen bloqueados.
--
-- Uso: ejecutar sobre una base vacía. Todas las inserciones están protegidas
-- con "where not exists" o "on conflict", así que volver a correrlo no
-- duplica filas.

begin;

-- ---------------------------------------------------------------------------
-- Ajustes de la tienda (fila única, id = true)
-- mxn_per_usd queda null: el precio en USD sigue pendiente de decisión.
-- ---------------------------------------------------------------------------
insert into public.store_settings as s
  (id, mxn_per_usd, payment_instructions, payment_method, support_email, whatsapp, logo_url, maintenance_enabled, maintenance_message)
select true, null, '', 'Confirmación manual', 'soporte@anitrax.store', '', '', false,
       'Estamos en mantenimiento. Volveremos pronto.'
where not exists (select 1 from public.store_settings);

-- ---------------------------------------------------------------------------
-- Categorías
-- ---------------------------------------------------------------------------
insert into public.categories (name, slug, active, sort_order) values
  ('Diamantes', 'diamantes', true, 1),
  ('Pases',     'pases',     true, 2),
  ('Tarjetas',  'tarjetas',  true, 3),
  ('Juegos',    'juegos',    true, 4)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Productos: los 10 de la copia guardada del catálogo, con sus precios MXN.
-- image_url queda vacío: las imágenes no llegan con el remix.
-- ---------------------------------------------------------------------------
insert into public.products (category_id, name, description, image_url, price_mxn, price_usd, available, active, featured, on_sale)
select c.id, v.name, v.description, '', v.price_mxn, null, true, true, v.featured, false
from (values
  ('diamantes', '110 Diamantes',          '110 diamantes para Free Fire.',            15.00, false),
  ('diamantes', '341 Diamantes',          '341 diamantes para Free Fire.',            41.00, false),
  ('diamantes', '572 Diamantes',          '572 diamantes para Free Fire.',            66.00, false),
  ('diamantes', '1166 Diamantes',         '1166 diamantes para Free Fire.',          123.00, false),
  ('diamantes', '2398 Diamantes',         '2398 diamantes para Free Fire. Popular.', 240.00, true),
  ('diamantes', '6160 Diamantes',         '6160 diamantes para Free Fire.',          600.00, false),
  ('pases',     'Pase Booyah Premium',    'Pase Booyah Premium para Free Fire.',      43.00, false),
  ('tarjetas',  'Tarjeta semanal básica', 'Tarjeta semanal básica.',                   9.00, false),
  ('tarjetas',  'Tarjeta semanal',        'Tarjeta semanal.',                         32.50, false),
  ('tarjetas',  'Tarjeta mensual',        'Tarjeta mensual.',                        137.00, false)
) as v (slug, name, description, price_mxn, featured)
join public.categories c on c.slug = v.slug
where not exists (select 1 from public.products p where p.name = v.name);

-- ---------------------------------------------------------------------------
-- Métodos de pago: los cuatro, desactivados y sin datos de recepción.
-- Se activan solo cuando el propietario entregue sus datos reales.
-- ---------------------------------------------------------------------------
insert into public.payment_methods (name, slug, instructions, receiving_details, message, active) values
  ('Transferencia', 'transferencia', '', '', '', false),
  ('OXXO',          'oxxo',          '', '', '', false),
  ('Zelle',         'zelle',         '', '', '', false),
  ('Binance',       'binance',       '', '', '', false)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Módulos FINANCE: POINTS y WALLET activos; PAY y TRUST bloqueados.
-- Los códigos en la base son en minúsculas y una restricción obliga a que
-- pay y trust sigan desactivados.
-- ---------------------------------------------------------------------------
insert into public.finance_modules (code, enabled, config) values
  ('points', true, '{"purchase_mxn":10,"purchase_points":1,"redemption_points":100,"redemption_mxn":10,"redemption_min_mxn":50,"max_discount_percent":50,"referrer_points":50,"new_customer_points":25,"referral_min_mxn":100,"referrals_enabled":true,"expiry_days":null,"usd_rate":null}'::jsonb),
  ('wallet', true, '{"recharge_min":50,"recharge_max":5000,"promo_max_percent":50,"promo_first":true,"max_pending_requests":3}'::jsonb),
  ('pay',    false, '{}'::jsonb),
  ('trust',  false, '{}'::jsonb)
on conflict (code) do nothing;

commit;

-- ---------------------------------------------------------------------------
-- Disparadores de auth.users: las funciones ya existen en la base, pero el
-- remix no trae los disparadores pegados a la tabla. Volver a pegarlos:
--
--   create trigger create_customer
--     after insert on auth.users
--     for each row execute function public.create_customer();
--
--   create trigger points_signup_referral
--     after insert on auth.users
--     for each row execute function public.points_signup_referral();
--
--   create trigger assign_owner
--     after insert or update of email_confirmed_at on auth.users
--     for each row execute function public.assign_owner();
--
-- assign_owner solo concede administrador a emautjjr@gmail.com después de que
-- confirme su correo.
-- ---------------------------------------------------------------------------

-- Carga las ofertas Evo Max iniciales como borradores inactivos.
-- No activa ventas ni crea mappings de proveedor.
with offers(weapon_name,from_level,to_level,fragments,price_mxn) as (
  values
    ('AK47',1,3,90,85.50),('AK47',3,5,360,282.00),('AK47',5,7,1000,700.00),
    ('M1014 Flama',1,3,90,85.50),('M1014 Flama',3,5,360,282.00),('M1014 Flama',5,7,1000,700.00),
    ('MP40 Cobra',1,3,90,85.50),('MP40 Cobra',3,5,360,282.00),('MP40 Cobra',5,7,1000,700.00),
    ('M60',1,3,90,85.50),('M60',3,5,360,282.00),('M60',5,7,1000,700.00),
    ('AWM',1,3,90,85.50),('AWM',3,5,360,282.00),('AWM',5,7,1000,700.00),
    ('MP40 Cromasónica',1,3,90,85.50),('MP40 Cromasónica',3,5,380,296.00),('MP40 Cromasónica',5,7,1000,700.00),('MP40 Cromasónica',5,8,1700,1190.00)
)
insert into public.products (
  id,name,category_id,description,image_url,price_mxn,price_usd,active,available,featured,on_sale,is_evo_max,evo_weapon_name,evo_from_level,evo_to_level,evo_fragments_required
)
select
  gen_random_uuid(),
  'Evo Max — ' || o.weapon_name || ' — Nivel ' || o.from_level || ' a ' || o.to_level,
  c.id,
  'Oferta Evo Max de ' || o.weapon_name || '. Mejora del nivel ' || o.from_level || ' al ' || o.to_level || ' con ' || o.fragments || ' fragmentos.',
  '/site-assets/evo-max-banner.jpg',
  o.price_mxn,
  null,
  false,
  false,
  false,
  true,
  true,
  o.weapon_name,
  o.from_level,
  o.to_level,
  o.fragments
from offers o
cross join lateral (select id from public.categories where slug = 'evo-max' limit 1) c
where not exists (
  select 1 from public.products p
  where p.is_evo_max = true
    and p.evo_weapon_name = o.weapon_name
    and p.evo_from_level = o.from_level
    and p.evo_to_level = o.to_level
);

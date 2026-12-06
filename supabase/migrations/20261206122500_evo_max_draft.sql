-- Permite guardar una referencia Evo Max inactiva para configurarla desde Administración.
-- Las ofertas activas siguen requiriendo arma, niveles y fragmentos válidos.
alter table public.products
drop constraint if exists products_evo_level_range_check;

alter table public.products
add constraint products_evo_level_range_check
check (
  not is_evo_max
  or (
    not active
    and not available
  )
  or (
    evo_weapon_name <> ''
    and evo_from_level between 1 and 6
    and evo_to_level between 2 and 8
    and evo_to_level > evo_from_level
    and evo_fragments_required is not null
    and evo_fragments_required > 0
  )
);

-- Asocia las imágenes transparentes restantes y corrige la MP40 Cobra.
update public.products
set image_url = case evo_weapon_name
  when 'AK47' then '/site-assets/evo-max/ak47-flama-azul.png'
  when 'M1014 Flama' then '/site-assets/evo-max/m1014.png'
  when 'MP40 Cobra' then '/site-assets/evo-max/mp40-cobra.png'
  else image_url
end
where is_evo_max = true
  and evo_weapon_name in ('AK47','M1014 Flama','MP40 Cobra');

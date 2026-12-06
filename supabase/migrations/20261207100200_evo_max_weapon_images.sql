-- Asocia los recursos PNG transparentes a las armas Evo Max configuradas.
update public.products
set image_url = case evo_weapon_name
  when 'AWM' then '/site-assets/evo-max/awm-abismo-cosmico.png'
  when 'M60' then '/site-assets/evo-max/m60-destruyesuenos.png'
  when 'MP40 Cobra' then '/site-assets/evo-max/mp40-cobra.png'
  when 'MP40 Cromasónica' then '/site-assets/evo-max/mp40-cromatica.png'
  else image_url
end
where is_evo_max = true
  and evo_weapon_name in ('AWM','M60','MP40 Cobra','MP40 Cromasónica');

-- No publicar ofertas Evo Max hasta configurar y validar sus mappings de proveedor.
update public.products
set active = false,
    available = false
where is_evo_max = true
  and (active = true or available = true);

-- El cliente solo puede leer sus entregas; nunca reclamar ni finalizar estados.
revoke all on function public.claim_order_delivery(uuid) from public, anon, authenticated;
revoke all on function public.finish_order_delivery(uuid,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.claim_order_delivery(uuid) to service_role;
grant execute on function public.finish_order_delivery(uuid,text,text,text,text,text,text,text,jsonb) to service_role;

-- Remove the legacy checkout_wallet overload that used a UUID payment method.
-- The store now uses the wallet-only text signature; keeping both overloads makes
-- PostgREST unable to resolve the RPC call from JSON arguments.
drop function if exists public.checkout_wallet(text, text, uuid, integer, boolean, boolean, text, text, boolean);
notify pgrst, 'reload schema';

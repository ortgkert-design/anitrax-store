-- pay_overview() already exists in the production database. Reload PostgREST's
-- schema cache so newly applied PAY RPCs are immediately visible to clients.
NOTIFY pgrst, 'reload schema';

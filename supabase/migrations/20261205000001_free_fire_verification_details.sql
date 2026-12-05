alter table public.free_fire_verifications
  add column if not exists details jsonb not null default '{}'::jsonb;

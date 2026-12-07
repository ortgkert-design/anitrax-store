-- A Free Fire LD may belong to only one customer profile.
-- Empty values remain allowed for accounts that have not linked an LD yet.
create unique index if not exists profiles_free_fire_id_unique
  on public.profiles (free_fire_id)
  where free_fire_id is not null and btrim(free_fire_id) <> '';

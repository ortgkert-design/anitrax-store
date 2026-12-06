alter table public.store_settings
  add column if not exists profile_image_url text not null default '',
  add column if not exists profile_cover_url text not null default '';

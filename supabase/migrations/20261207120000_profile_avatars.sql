-- ANITRAX STORE: managed profile avatar catalog.
-- Reuses profiles.avatar_url and the existing public store-images bucket.

create table if not exists public.profile_avatars (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  image_url text not null check (image_url like 'avatars/%' or image_url like 'https://%'),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (image_url)
);

create index if not exists profile_avatars_active_order_idx
  on public.profile_avatars (active, sort_order, created_at);

alter table public.profile_avatars enable row level security;

revoke all on public.profile_avatars from anon;
grant select, insert, update, delete on public.profile_avatars to authenticated;

drop policy if exists profile_avatars_read_active on public.profile_avatars;
create policy profile_avatars_read_active on public.profile_avatars
  for select to authenticated
  using (active or public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists profile_avatars_admin_write on public.profile_avatars;
create policy profile_avatars_admin_write on public.profile_avatars
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

create or replace function public.validate_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if nullif(btrim(new.avatar_url), '') is not null
     and not exists (
       select 1
       from public.profile_avatars a
       where a.image_url = new.avatar_url
         and a.active
     ) then
    raise exception 'avatar_not_available' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_profile_avatar() from public;
grant execute on function public.validate_profile_avatar() to authenticated, service_role;

drop trigger if exists profiles_validate_avatar on public.profiles;
create trigger profiles_validate_avatar
before insert or update of avatar_url on public.profiles
for each row execute function public.validate_profile_avatar();

create or replace function public.sync_removed_profile_avatar()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set avatar_url = null where avatar_url = old.image_url;
    return old;
  end if;

  if not new.active then
    update public.profiles set avatar_url = null where avatar_url = new.image_url;
  elsif tg_op = 'UPDATE' and old.image_url is distinct from new.image_url then
    update public.profiles set avatar_url = new.image_url where avatar_url = old.image_url;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_removed_profile_avatar() from public;
grant execute on function public.sync_removed_profile_avatar() to authenticated, service_role;

drop trigger if exists profile_avatars_sync_profiles on public.profile_avatars;
create trigger profile_avatars_sync_profiles
after update of image_url, active or delete on public.profile_avatars
for each row execute function public.sync_removed_profile_avatar();

create or replace function public.profile_avatars_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profile_avatars_set_updated_at on public.profile_avatars;
create trigger profile_avatars_set_updated_at
before update on public.profile_avatars
for each row execute function public.profile_avatars_updated_at();

create or replace function public.set_profile_avatar(_avatar_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_image_url text;
  v_name text;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if _avatar_id is not null then
    select image_url, name into v_image_url, v_name
    from public.profile_avatars
    where id = _avatar_id and active;
    if v_image_url is null then
      raise exception 'avatar_not_available' using errcode = '22023';
    end if;
  end if;

  update public.profiles
  set avatar_url = v_image_url
  where id = v_user;

  if not found then
    raise exception 'profile_not_found' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'avatar_id', _avatar_id,
    'avatar_url', v_image_url,
    'name', v_name
  );
end;
$$;

revoke all on function public.set_profile_avatar(uuid) from public;
grant execute on function public.set_profile_avatar(uuid) to authenticated;

notify pgrst, 'reload schema';

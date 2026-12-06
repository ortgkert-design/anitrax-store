-- ANITRAX phase 1: authentication profiles and roles.
-- New Supabase only. No user data is copied; PAY remains unavailable.

create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('admin','user');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.order_status as enum (
    'Pendiente de pago',
    'Pago en revisión',
    'Pago confirmado',
    'En proceso',
    'Completado',
    'Cancelado'
  );
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default '',
  email text not null default '',
  full_name text not null default '',
  phone text not null default '',
  free_fire_id text not null default '',
  free_fire_nickname text not null default '',
  free_fire_region text not null default '',
  free_fire_verified_at timestamptz,
  customer_code text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);

create index if not exists profiles_username_idx on public.profiles (lower(username));
create index if not exists profiles_free_fire_id_idx on public.profiles (free_fire_id) where free_fire_id <> '';
create index if not exists user_roles_user_id_idx on public.user_roles (user_id);

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

revoke all on public.profiles from anon;
revoke all on public.user_roles from anon;
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (auth.uid() = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists user_roles_select_own on public.user_roles;
create policy user_roles_select_own on public.user_roles
  for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, username, email, full_name, phone, free_fire_id)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'username'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'free_fire_id', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user_profile() from public;
grant execute on function public.handle_new_user_profile() to service_role;

drop trigger if exists z_handle_new_user_profile on auth.users;
create trigger z_handle_new_user_profile
after insert on auth.users
for each row execute function public.handle_new_user_profile();

insert into public.profiles (id, username, email, full_name, phone, free_fire_id)
select u.id,
       coalesce(nullif(btrim(u.raw_user_meta_data ->> 'username'), ''), split_part(coalesce(u.email, ''), '@', 1)),
       coalesce(u.email, ''),
       coalesce(u.raw_user_meta_data ->> 'full_name', ''),
       coalesce(u.raw_user_meta_data ->> 'phone', ''),
       coalesce(u.raw_user_meta_data ->> 'free_fire_id', '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
limit 1000;

notify pgrst, 'reload schema';

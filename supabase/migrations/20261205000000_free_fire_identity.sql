alter table public.profiles
  add column if not exists free_fire_region text not null default '',
  add column if not exists free_fire_nickname text not null default '',
  add column if not exists free_fire_verified_at timestamptz;

alter table public.profiles drop constraint if exists profiles_free_fire_region_check;
alter table public.profiles add constraint profiles_free_fire_region_check check (free_fire_region in ('', 'br', 'sg', 'ind'));

create table if not exists public.free_fire_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  uid text not null check (uid ~ '^[0-9]{5,15}$'),
  region text not null check (region in ('br', 'sg', 'ind')),
  nickname text not null check (char_length(nickname) between 1 and 80),
  context text not null default 'profile' check (context in ('signup', 'profile', 'checkout', 'lookup')),
  created_at timestamptz not null default now()
);

create index if not exists free_fire_verifications_user_created_idx on public.free_fire_verifications(user_id, created_at desc);
alter table public.free_fire_verifications enable row level security;
drop policy if exists free_fire_verifications_select_own on public.free_fire_verifications;
create policy free_fire_verifications_select_own on public.free_fire_verifications for select using (auth.uid() = user_id);
drop policy if exists free_fire_verifications_insert_own on public.free_fire_verifications;
create policy free_fire_verifications_insert_own on public.free_fire_verifications for insert with check (auth.uid() = user_id);

create or replace function public.sync_free_fire_identity_from_metadata()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := coalesce(new.raw_user_meta_data ->> 'free_fire_id', '');
  v_region text := lower(coalesce(new.raw_user_meta_data ->> 'free_fire_region', ''));
  v_nickname text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if v_uid ~ '^[0-9]{5,15}$' and v_region in ('br', 'sg', 'ind') and char_length(v_nickname) between 1 and 80 then
    update public.profiles
      set username = v_nickname,
          free_fire_id = v_uid,
          free_fire_region = v_region,
          free_fire_nickname = v_nickname,
          free_fire_verified_at = now()
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists z_sync_free_fire_identity on auth.users;
create trigger z_sync_free_fire_identity
after insert on auth.users
for each row execute function public.sync_free_fire_identity_from_metadata();

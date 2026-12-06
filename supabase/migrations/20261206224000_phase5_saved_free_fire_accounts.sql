-- ANITRAX phase 5: saved Free Fire accounts.
-- Stores only identities returned by the provider; no invented player data.

create table if not exists public.saved_free_fire_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  uid text not null check (uid ~ '^[0-9]{5,15}$'),
  region text not null check (region in ('br', 'sg', 'ind')),
  nickname text not null,
  details jsonb not null default '{}'::jsonb,
  avatar_url text not null default '',
  context text not null default 'profile',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, uid, region)
);

create index if not exists saved_free_fire_accounts_user_idx
  on public.saved_free_fire_accounts(user_id, updated_at desc);

create unique index if not exists saved_free_fire_accounts_one_default_idx
  on public.saved_free_fire_accounts(user_id) where is_default;

alter table public.saved_free_fire_accounts enable row level security;
revoke all on public.saved_free_fire_accounts from anon;
grant select, insert, update, delete on public.saved_free_fire_accounts to authenticated;

drop policy if exists saved_free_fire_accounts_owner_all on public.saved_free_fire_accounts;
create policy saved_free_fire_accounts_owner_all on public.saved_free_fire_accounts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.save_free_fire_account(
  _uid text,
  _region text,
  _nickname text,
  _details jsonb default '{}'::jsonb,
  _avatar_url text default '',
  _context text default 'profile',
  _make_default boolean default false
)
returns public.saved_free_fire_accounts
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_user uuid := auth.uid(); v_row public.saved_free_fire_accounts;
begin
  if v_user is null then raise exception 'not_authenticated'; end if;
  if _uid !~ '^[0-9]{5,15}$' then raise exception 'invalid_free_fire_id'; end if;
  if _region not in ('br','sg','ind') then raise exception 'invalid_free_fire_region'; end if;
  if nullif(btrim(coalesce(_nickname, '')), '') is null then raise exception 'missing_free_fire_nickname'; end if;
  if _make_default then
    update public.saved_free_fire_accounts set is_default = false, updated_at = now() where user_id = v_user and is_default;
  end if;
  insert into public.saved_free_fire_accounts (user_id, uid, region, nickname, details, avatar_url, context, is_default, updated_at)
  values (v_user, _uid, _region, left(btrim(_nickname), 120), coalesce(_details, '{}'::jsonb), left(coalesce(_avatar_url, ''), 2000000), left(coalesce(_context, 'profile'), 40), _make_default, now())
  on conflict (user_id, uid, region) do update set
    nickname = excluded.nickname,
    details = excluded.details,
    avatar_url = excluded.avatar_url,
    context = excluded.context,
    is_default = case when _make_default then true else public.saved_free_fire_accounts.is_default end,
    updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.list_saved_free_fire_accounts()
returns setof public.saved_free_fire_accounts
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select * from public.saved_free_fire_accounts
  where user_id = (select auth.uid())
  order by is_default desc, updated_at desc;
$$;

revoke all on function public.save_free_fire_account(text,text,text,jsonb,text,text,boolean) from public, anon;
revoke all on function public.list_saved_free_fire_accounts() from public, anon;
grant execute on function public.save_free_fire_account(text,text,text,jsonb,text,text,boolean) to authenticated;
grant execute on function public.list_saved_free_fire_accounts() to authenticated;

notify pgrst, 'reload schema';

-- ANITRAX Evo Max: offer metadata is inactive until an administrator configures each offer.
alter table public.store_settings
  add column if not exists evo_max_enabled boolean not null default false;

alter table public.products
  add column if not exists is_evo_max boolean not null default false,
  add column if not exists evo_weapon_name text not null default '',
  add column if not exists evo_from_level integer,
  add column if not exists evo_to_level integer,
  add column if not exists evo_fragments_required integer;

alter table public.products
  drop constraint if exists products_evo_level_range_check;
alter table public.products
  add constraint products_evo_level_range_check
  check (
    not is_evo_max
    or (
      evo_weapon_name <> ''
      and evo_from_level between 1 and 6
      and evo_to_level between 2 and 7
      and evo_to_level > evo_from_level
      and evo_fragments_required is not null
      and evo_fragments_required > 0
    )
  );

create index if not exists products_evo_max_idx
  on public.products(is_evo_max, active, available, name);

comment on column public.products.is_evo_max is 'Offer shown in the separate Evo Max section; it is still a normal cart product.';
comment on column public.products.evo_weapon_name is 'Weapon name shown to the customer; never exposes the provider fragment bundle.';
comment on column public.products.evo_fragments_required is 'Server-side quantity used later to compose the Central One fragment package bundle.';

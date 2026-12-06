-- ANITRAX phase 2: catalog, products, banners and public store settings.
-- New Supabase only. Payment and financial tables are intentionally out of scope.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  active boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  image_url text not null default '',
  price_mxn numeric(12,2) not null check (price_mxn >= 0),
  price_usd numeric(12,2) check (price_usd is null or price_usd >= 0),
  available boolean not null default true,
  active boolean not null default true,
  featured boolean not null default false,
  on_sale boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.site_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  eyebrow text not null default '',
  description text not null default '',
  image_url text not null default '',
  link_url text not null default '',
  cta_label text not null default '',
  product_id uuid references public.products(id) on delete set null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id boolean primary key default true check (id = true),
  mxn_per_usd numeric(12,4) check (mxn_per_usd is null or mxn_per_usd > 0),
  payment_instructions text not null default '',
  payment_method text not null default 'Confirmación manual',
  support_email text not null default '',
  whatsapp text not null default '',
  logo_url text not null default '',
  maintenance_enabled boolean not null default false,
  maintenance_message text not null default 'Estamos en mantenimiento. Volveremos pronto.'
);

create index if not exists products_category_active_idx on public.products(category_id, active, available);
create index if not exists products_featured_idx on public.products(featured, active, available);
create index if not exists site_banners_active_sort_idx on public.site_banners(active, sort_order);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

revoke all on function public.has_role(uuid, public.app_role) from public;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;

alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.site_banners enable row level security;
alter table public.store_settings enable row level security;

revoke all on public.categories, public.products, public.site_banners, public.store_settings from anon, authenticated;
grant select on public.categories, public.products, public.site_banners, public.store_settings to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.site_banners, public.store_settings to authenticated;

drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories for select to anon, authenticated using (active or public.has_role(auth.uid(), 'admin'::public.app_role));
drop policy if exists categories_admin_write on public.categories;
create policy categories_admin_write on public.categories for all to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role)) with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products for select to anon, authenticated using ((active and available) or public.has_role(auth.uid(), 'admin'::public.app_role));
drop policy if exists products_admin_write on public.products;
create policy products_admin_write on public.products for all to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role)) with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists site_banners_public_read on public.site_banners;
create policy site_banners_public_read on public.site_banners for select to anon, authenticated using (active or public.has_role(auth.uid(), 'admin'::public.app_role));
drop policy if exists site_banners_admin_write on public.site_banners;
create policy site_banners_admin_write on public.site_banners for all to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role)) with check (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists store_settings_public_read on public.store_settings;
create policy store_settings_public_read on public.store_settings for select to anon, authenticated using (true);
drop policy if exists store_settings_admin_write on public.store_settings;
create policy store_settings_admin_write on public.store_settings for all to authenticated using (public.has_role(auth.uid(), 'admin'::public.app_role)) with check (public.has_role(auth.uid(), 'admin'::public.app_role));

insert into public.categories (name, slug, active, sort_order) values
  ('Diamantes', 'diamantes', true, 1),
  ('Pases', 'pases', true, 2),
  ('Tarjetas', 'tarjetas', true, 3),
  ('Juegos', 'juegos', true, 4)
on conflict (slug) do nothing;

insert into public.products (category_id, name, description, image_url, price_mxn, price_usd, available, active, featured, on_sale)
select c.id, v.name, v.description, '', v.price_mxn, null, true, true, v.featured, false
from (values
  ('diamantes', '110 Diamantes', '110 diamantes para Free Fire.', 15.00::numeric, false),
  ('diamantes', '341 Diamantes', '341 diamantes para Free Fire.', 41.00::numeric, false),
  ('diamantes', '572 Diamantes', '572 diamantes para Free Fire.', 66.00::numeric, false),
  ('diamantes', '1166 Diamantes', '1166 diamantes para Free Fire.', 123.00::numeric, false),
  ('diamantes', '2398 Diamantes', '2398 diamantes para Free Fire. Popular.', 240.00::numeric, true),
  ('diamantes', '6160 Diamantes', '6160 diamantes para Free Fire.', 600.00::numeric, false),
  ('pases', 'Pase Booyah Premium', 'Pase Booyah Premium para Free Fire.', 43.00::numeric, false),
  ('tarjetas', 'Tarjeta semanal básica', 'Tarjeta semanal básica.', 9.00::numeric, false),
  ('tarjetas', 'Tarjeta semanal', 'Tarjeta semanal.', 32.50::numeric, false),
  ('tarjetas', 'Tarjeta mensual', 'Tarjeta mensual.', 137.00::numeric, false)
) as v (slug, name, description, price_mxn, featured)
join public.categories c on c.slug = v.slug
where not exists (select 1 from public.products p where p.name = v.name);

insert into public.store_settings (id, mxn_per_usd, payment_instructions, payment_method, support_email, whatsapp, logo_url, maintenance_enabled, maintenance_message)
values (true, null, '', 'Confirmación manual', 'emautjjr@gmail.com', '', '', false, 'Estamos en mantenimiento. Volveremos pronto.')
on conflict (id) do nothing;

notify pgrst, 'reload schema';

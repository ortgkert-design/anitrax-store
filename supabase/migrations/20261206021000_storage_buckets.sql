-- Storage required by the admin catalog/banner editor and payment receipts.
-- Product/banner assets are public for storefront delivery; uploads remain admin-only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-images',
  'store-images',
  true,
  52428800,
  array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-receipts',
  'payment-receipts',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Re-running this migration must remain safe.
drop policy if exists "store images admin upload" on storage.objects;
drop policy if exists "store images admin update" on storage.objects;
drop policy if exists "store images admin delete" on storage.objects;
drop policy if exists "payment receipts owner upload" on storage.objects;
drop policy if exists "payment receipts owner read" on storage.objects;
drop policy if exists "payment receipts admin read" on storage.objects;

create policy "store images admin upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'store-images'
  and public.has_role(auth.uid(), 'admin')
);

create policy "store images admin update"
on storage.objects for update to authenticated
using (
  bucket_id = 'store-images'
  and public.has_role(auth.uid(), 'admin')
)
with check (
  bucket_id = 'store-images'
  and public.has_role(auth.uid(), 'admin')
);

create policy "store images admin delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'store-images'
  and public.has_role(auth.uid(), 'admin')
);

create policy "payment receipts owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'payment-receipts'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "payment receipts owner read"
on storage.objects for select to authenticated
using (
  bucket_id = 'payment-receipts'
  and (
    (storage.foldername(name))[1] = (select auth.uid()::text)
    or public.has_role(auth.uid(), 'admin')
  )
);

create policy "payment receipts admin read"
on storage.objects for delete to authenticated
using (
  bucket_id = 'payment-receipts'
  and public.has_role(auth.uid(), 'admin')
);

-- Reverts 20261118000400_hero_slides.sql.
-- WARNING: deletes the slide list. The image files stay in storage under hero/.

begin;

drop table if exists public.hero_slides;

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin()
              and (storage.foldername(name))[1] = 'products');

commit;

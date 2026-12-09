-- Reverts 20261118000300_product_drafts.sql.
-- WARNING: any product that is still a draft becomes visible in the store when
-- this runs (the hiding rule goes away). Publish or archive drafts first.

begin;

drop policy if exists products_read on public.products;
create policy products_read on public.products for select to anon, authenticated
  using (deleted_at is null or public.is_admin());

drop policy if exists product_images_read on public.product_images;
create policy product_images_read on public.product_images for select to anon, authenticated
  using (public.is_admin() or exists (
    select 1 from public.products p where p.id = product_images.product_id and p.deleted_at is null));

drop index if exists public.products_draft_idx;
alter table public.products drop column if exists is_draft;

commit;

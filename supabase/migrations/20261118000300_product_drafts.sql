-- =============================================================================
-- Draft products (used by bulk photo upload)
-- =============================================================================
-- A draft is a product that exists in the admin panel but is hidden from the
-- store until an administrator adds the real details and publishes it.
--
-- Safe to run more than once. Existing products become non-drafts (is_draft
-- defaults to false), so nothing changes for them.
-- =============================================================================

begin;

alter table public.products
  add column if not exists is_draft boolean not null default false;

create index if not exists products_draft_idx on public.products (is_draft) where is_draft;

-- The public store may only read published, non-archived products.
-- Administrators still see everything (drafts and archived).
drop policy if exists products_read on public.products;
create policy products_read on public.products for select to anon, authenticated
  using ((deleted_at is null and not is_draft) or public.is_admin());

-- Images follow the same rule so a draft's photos are not listed publicly either.
drop policy if exists product_images_read on public.product_images;
create policy product_images_read on public.product_images for select to anon, authenticated
  using (public.is_admin() or exists (
    select 1 from public.products p
    where p.id = product_images.product_id and p.deleted_at is null and not p.is_draft));

commit;

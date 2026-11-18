-- =============================================================================
-- ROLLBACK for 20261118000000_harden_schema_rls_storage.sql
-- =============================================================================
-- WARNING: this re-opens the database to anonymous writes, which is how it was
-- before the migration. Use only if you must go back to the old frontend.
--
-- It removes the policies, triggers, functions and the admin/audit tables that
-- the migration created. Added columns are left in place (dropping them would
-- discard data written after the migration).
--
-- To restore row data exactly as it was before the migration, see section 3.
-- =============================================================================

begin;

-- 1. Policies, triggers, functions
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('products', 'product_images', 'reviews', 'orders', 'order_items')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

drop policy if exists product_images_admin_select on storage.objects;
drop policy if exists product_images_admin_insert on storage.objects;
drop policy if exists product_images_admin_update on storage.objects;
drop policy if exists product_images_admin_delete on storage.objects;

drop trigger if exists trg_audit_products        on public.products;
drop trigger if exists trg_audit_product_images  on public.product_images;
drop trigger if exists trg_audit_reviews         on public.reviews;
drop trigger if exists trg_products_updated_at   on public.products;
drop trigger if exists trg_product_images_updated_at on public.product_images;
drop trigger if exists trg_reviews_sync_status   on public.reviews;

drop function if exists public.admin_dashboard_stats();
drop function if exists public.admin_update_profile(text);
drop function if exists public.admin_update(uuid, text, boolean);
drop function if exists public.admin_grant(text, text, text);
drop function if exists public.admin_list();
drop function if exists public.reviews_sync_status();

-- 2. Previous (permissive) access
create policy "Allow public all on products" on public.products for all to public using (true) with check (true);
create policy "Allow public all on product_images" on public.product_images for all to public using (true) with check (true);
create policy "Allow public all on reviews" on public.reviews for all to public using (true) with check (true);
create policy "Allow public all on orders" on public.orders for all to public using (true) with check (true);
create policy "Allow public all on order_items" on public.order_items for all to public using (true) with check (true);
grant all on public.products, public.product_images, public.reviews, public.orders, public.order_items to anon, authenticated;

drop table if exists public.audit_log;
drop table if exists public.admin_users cascade;   -- cascade drops is_admin()-dependent objects
drop function if exists public.is_owner();
drop function if exists public.is_admin();
drop function if exists public.log_audit();

commit;

-- 3. OPTIONAL: restore row data from the pre-migration snapshot.
--    Review carefully first: this replaces current rows with the snapshot.
-- begin;
--   truncate public.order_items, public.orders, public.product_images, public.reviews, public.products;
--   insert into public.products       select * from backup_20261118.products;        -- columns added later get defaults
--   insert into public.reviews        select * from backup_20261118.reviews;
--   insert into public.product_images select * from backup_20261118.product_images;
--   insert into public.orders         select * from backup_20261118.orders;
--   insert into public.order_items    select * from backup_20261118.order_items;
-- commit;

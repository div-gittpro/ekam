-- Reverts 20261118000500_checkout_orders.sql.
-- Recorded orders and their items are KEPT; only the checkout function and the
-- dashboard figures go away. The added columns are left in place (dropping
-- them would delete order data). To remove them too, see the commented lines.

begin;

drop function if exists public.place_order(text, jsonb, jsonb, jsonb);

create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v jsonb;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'products_active',         (select count(*) from products where deleted_at is null),
    'products_in_stock',       (select count(*) from products where deleted_at is null and status = 'in_stock'),
    'products_out_of_stock',   (select count(*) from products where deleted_at is null and status = 'out_of_stock'),
    'products_archived',       (select count(*) from products where deleted_at is not null),
    'products_without_image',  (select count(*) from products p where p.deleted_at is null
                                  and not exists (select 1 from product_images i where i.product_id = p.id)),
    'products_bestseller',     (select count(*) from products where deleted_at is null and is_bestseller),
    'products_new_arrival',    (select count(*) from products where deleted_at is null and is_new_arrival),
    'products_added_30d',      (select count(*) from products where created_at >= now() - interval '30 days'),
    'reviews_pending',         (select count(*) from reviews where status = 'pending'),
    'reviews_approved',        (select count(*) from reviews where status = 'approved'),
    'reviews_hidden',          (select count(*) from reviews where status = 'hidden'),
    'reviews_received_30d',    (select count(*) from reviews where created_at >= now() - interval '30 days'),
    'reviews_avg_rating',      (select round(avg(rating)::numeric, 2) from reviews where status = 'approved'),
    'admins_active',           (select count(*) from admin_users where is_active),
    'admins_inactive',         (select count(*) from admin_users where not is_active)
  ) into v;
  return v;
end $$;

-- Optional, deletes data:
-- alter table public.order_items drop column if exists colour, drop column if exists line_total;
-- alter table public.orders drop column if exists email, drop column if exists payment_method, ...;

commit;

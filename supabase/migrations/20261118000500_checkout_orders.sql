-- =============================================================================
-- Record storefront checkouts as orders + order counts/revenue on the dashboard
-- =============================================================================
-- Visitors still cannot read or write the orders tables directly. They can only
-- call public.place_order(), which looks up every price in the products table
-- itself (so a tampered browser cannot change what an order costs) and then
-- writes the order and its items in one transaction.
--
-- Safe to run more than once. Does not delete or change existing rows.
-- =============================================================================

begin;

-- 1. Extra order columns used by the checkout -----------------------------------
alter table public.orders
  add column if not exists email          text,
  add column if not exists payment_method text,
  add column if not exists subtotal       numeric(12,2) not null default 0,
  add column if not exists addons_total   numeric(12,2) not null default 0,
  add column if not exists total_amount   numeric(12,2) not null default 0,
  add column if not exists item_count     integer       not null default 0,
  add column if not exists add_ons        jsonb         not null default '{}'::jsonb,
  add column if not exists gift_note      text,
  add column if not exists address        jsonb         not null default '{}'::jsonb,
  add column if not exists source         text          not null default 'whatsapp';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'orders_payment_method_valid' and conrelid = 'public.orders'::regclass) then
    alter table public.orders add constraint orders_payment_method_valid check (payment_method is null or payment_method in ('upi', 'cod'));
  end if;
end $$;

alter table public.order_items
  add column if not exists colour     text,
  add column if not exists line_total numeric(12,2) not null default 0;

create index if not exists orders_created_idx on public.orders (created_at desc);

-- 2. place_order(): the only way a visitor can create an order -------------------
create or replace function public.place_order(p_reference text, p_customer jsonb, p_items jsonb, p_extras jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id   uuid;
  v_item       jsonb;
  v_product    record;
  v_qty        integer;
  v_subtotal   numeric(12,2) := 0;
  v_addons     numeric(12,2) := 0;
  v_count      integer := 0;
  v_underskirt boolean := coalesce((p_extras->>'underskirt')::boolean, false);
  v_giftbox    boolean := coalesce((p_extras->>'gift_box')::boolean, false);
  v_fallpico   boolean := coalesce((p_extras->>'fall_pico')::boolean, false);
  v_payment    text    := p_customer->>'payment';
  v_name       text    := btrim(coalesce(p_customer->>'name', ''));
  v_phone      text    := btrim(coalesce(p_customer->>'phone', ''));
  v_address    jsonb   := coalesce(p_customer->'address', '{}'::jsonb);
  v_line1      text    := btrim(coalesce(v_address->>'line1', ''));
begin
  -- Basic checks (the checkout form checks the same things first).
  if p_reference is null or p_reference !~ '^EK-[0-9]{6}-[A-Z0-9]{4,8}$' then
    raise exception 'Invalid order reference' using errcode = '22023';
  end if;
  if char_length(v_name) not between 1 and 80 then raise exception 'Invalid name' using errcode = '22023'; end if;
  if char_length(regexp_replace(v_phone, '\D', '', 'g')) not between 7 and 15 then raise exception 'Invalid phone' using errcode = '22023'; end if;
  if char_length(v_line1) not between 1 and 160 then raise exception 'Invalid address' using errcode = '22023'; end if;
  if v_payment is null or v_payment not in ('upi', 'cod') then raise exception 'Invalid payment method' using errcode = '22023'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'An order needs between 1 and 30 items' using errcode = '22023';
  end if;
  if char_length(coalesce(p_customer->>'email', '')) > 120
     or char_length(coalesce(p_extras->>'gift_note', '')) > 300
     or char_length(v_address::text) > 2000 then
    raise exception 'Some details are too long' using errcode = '22023';
  end if;

  insert into public.orders (
    order_reference, customer_name, phone_number, email, delivery_address, address,
    payment_method, gift_note, add_ons, order_status, source
  ) values (
    p_reference,
    v_name,
    v_phone,
    nullif(btrim(coalesce(p_customer->>'email', '')), ''),
    concat_ws(', ',
      v_line1,
      nullif(btrim(coalesce(v_address->>'line2', '')), ''),
      nullif('Landmark: ' || nullif(btrim(coalesce(v_address->>'landmark', '')), ''), 'Landmark: '),
      nullif(btrim(coalesce(v_address->>'city', '')), ''),
      nullif(btrim(coalesce(v_address->>'state', '')) || ' ' || btrim(coalesce(v_address->>'pincode', '')), ' '),
      nullif(btrim(coalesce(v_address->>'country', '')), '')
    ),
    v_address,
    v_payment,
    case when v_giftbox then nullif(btrim(coalesce(p_extras->>'gift_note', '')), '') end,
    jsonb_build_object('fall_pico', v_fallpico, 'underskirt', v_underskirt, 'gift_box', v_giftbox),
    'pending',
    'whatsapp'
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty not between 1 and 20 then raise exception 'Invalid quantity' using errcode = '22023'; end if;

    -- Prices come from the products table, never from the browser.
    select p.id, p.name, p.price,
           (select coalesce(i.thumb_url, i.image_url) from public.product_images i where i.product_id = p.id order by i.display_order limit 1) as image
      into v_product
      from public.products p
     where p.id = (v_item->>'product_id')::uuid
       and p.deleted_at is null
       and not coalesce(p.is_draft, false);
    if not found then raise exception 'A product in the bag is no longer available' using errcode = 'P0002'; end if;

    insert into public.order_items (order_id, product_id, product_name, product_image, quantity, unit_price, colour, line_total)
    values (v_order_id, v_product.id, v_product.name, v_product.image, v_qty, v_product.price,
            nullif(left(btrim(coalesce(v_item->>'colour', '')), 40), ''), v_product.price * v_qty);

    v_subtotal := v_subtotal + v_product.price * v_qty;
    v_count := v_count + v_qty;
  end loop;

  -- Same add-on prices as the bag.
  v_addons := (case when v_underskirt then 650 else 0 end) + (case when v_giftbox then 250 else 0 end);

  update public.orders
     set subtotal = v_subtotal, addons_total = v_addons, total_amount = v_subtotal + v_addons, item_count = v_count
   where id = v_order_id;

  return jsonb_build_object('order_reference', p_reference, 'total', v_subtotal + v_addons, 'items', v_count);
end $$;

revoke all on function public.place_order(text, jsonb, jsonb, jsonb) from public;
grant execute on function public.place_order(text, jsonb, jsonb, jsonb) to anon, authenticated;

-- 3. Dashboard: order count and revenue -------------------------------------------
-- Same function as before with the order figures added.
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
    'admins_inactive',         (select count(*) from admin_users where not is_active),
    'orders_total',            (select count(*) from orders where coalesce(order_status, 'pending') <> 'cancelled'),
    'orders_30d',              (select count(*) from orders where coalesce(order_status, 'pending') <> 'cancelled' and created_at >= now() - interval '30 days'),
    'orders_cancelled',        (select count(*) from orders where order_status = 'cancelled'),
    'revenue_total',           (select coalesce(sum(total_amount), 0) from orders where coalesce(order_status, 'pending') <> 'cancelled'),
    'revenue_30d',             (select coalesce(sum(total_amount), 0) from orders where coalesce(order_status, 'pending') <> 'cancelled' and created_at >= now() - interval '30 days')
  ) into v;
  return v;
end $$;

commit;

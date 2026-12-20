-- =============================================================================
-- Shipping charges on orders
-- =============================================================================
-- Free shipping when items + services reach Rs 1,999. Below that: Rs 99 to Bihar
-- and Jharkhand, Rs 149 to every other state, metro and country. The charge is
-- worked out here (not in the browser) and added to the order total.
-- Same as place_order() from 20261118000500 plus the shipping lines.
-- Safe to run more than once.
-- =============================================================================

begin;

alter table public.orders
  add column if not exists shipping_amount numeric(12,2) not null default 0;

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
  v_shipping   numeric(12,2) := 0;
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

  v_addons := (case when v_underskirt then 650 else 0 end) + (case when v_giftbox then 250 else 0 end);

  v_shipping := case
    when v_subtotal + v_addons >= 1999 then 0
    when lower(btrim(coalesce(v_address->>'state', ''))) in ('bihar', 'jharkhand') then 99
    else 149
  end;

  update public.orders
     set subtotal = v_subtotal, addons_total = v_addons, shipping_amount = v_shipping,
         total_amount = v_subtotal + v_addons + v_shipping, item_count = v_count
   where id = v_order_id;

  return jsonb_build_object('order_reference', p_reference, 'total', v_subtotal + v_addons + v_shipping, 'shipping', v_shipping, 'items', v_count);
end $$;

revoke all on function public.place_order(text, jsonb, jsonb, jsonb) from public;
grant execute on function public.place_order(text, jsonb, jsonb, jsonb) to anon, authenticated;

commit;

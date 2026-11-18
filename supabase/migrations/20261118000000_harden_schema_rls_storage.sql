-- =============================================================================
-- HOUSE OF EKAM: schema alignment, access control, audit log, image storage
-- =============================================================================
-- Run once in the Supabase Dashboard -> SQL Editor (it is safe to re-run).
--
-- What this migration does NOT do:
--   * It does not drop any table or column.
--   * It does not delete any row.
-- Data corrections it does make (all reversible from the backup schema):
--   * products.category 'new-arrivals' / 'bestsellers' become 'sarees' with the
--     matching is_new_arrival / is_bestseller flag set.
--   * products.status NULL becomes 'in_stock'.
--   * reviews.status is backfilled from reviews.is_approved.
--
-- The whole script runs in one transaction: if any statement fails, nothing
-- is applied.
-- =============================================================================

begin;

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 0. Point-in-time snapshot of existing data (rollback source)
-- -----------------------------------------------------------------------------
create schema if not exists backup_20261118;
revoke all on schema backup_20261118 from public;

do $$
declare t text;
begin
  foreach t in array array['products', 'product_images', 'reviews', 'orders', 'order_items'] loop
    if to_regclass('public.' || t) is not null
       and to_regclass('backup_20261118.' || t) is null then
      execute format('create table backup_20261118.%I as table public.%I', t, t);
    end if;
  end loop;
end $$;

-- Helper used only during this migration.
create or replace function pg_temp.add_constraint_if_missing(p_table regclass, p_name text, p_def text)
returns void language plpgsql as $$
begin
  if not exists (select 1 from pg_constraint where conname = p_name and conrelid = p_table) then
    execute format('alter table %s add constraint %I %s', p_table, p_name, p_def);
  end if;
end $$;

-- Sets "default gen_random_uuid()" only when the id column really is uuid.
create or replace function pg_temp.uuid_default_if_uuid(p_table text, p_column text)
returns void language plpgsql as $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = p_table
      and column_name = p_column and data_type = 'uuid'
  ) then
    execute format('alter table public.%I alter column %I set default gen_random_uuid()', p_table, p_column);
  end if;
end $$;

-- Generic updated_at trigger function.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- -----------------------------------------------------------------------------
-- 1. PRODUCTS: add the columns the application needs
-- -----------------------------------------------------------------------------
alter table public.products
  add column if not exists sub_category      text,
  add column if not exists tag               text,
  add column if not exists alt               text,
  add column if not exists weave_type        text,
  add column if not exists shades            jsonb not null default '[]'::jsonb,
  add column if not exists shade_labels      jsonb not null default '[]'::jsonb,
  add column if not exists is_bestseller     boolean not null default false,
  add column if not exists is_new_arrival    boolean not null default false,
  add column if not exists availability_note text,
  add column if not exists deleted_at        timestamptz,
  add column if not exists created_at        timestamptz not null default now(),
  add column if not exists updated_at        timestamptz not null default now(),
  add column if not exists status            text;

select pg_temp.uuid_default_if_uuid('products', 'id');
alter table public.products alter column created_at set default now();
alter table public.products alter column updated_at set default now();
alter table public.products alter column status set default 'in_stock';

-- Data corrections: "new-arrivals" and "bestsellers" are flags, not categories.
update public.products set category = 'sarees', is_new_arrival = true where category = 'new-arrivals';
update public.products set category = 'sarees', is_bestseller  = true where category = 'bestsellers';
update public.products set status = 'in_stock' where status is null;

-- NOT VALID: enforced for new/updated rows without failing on unexpected legacy values.
select pg_temp.add_constraint_if_missing('public.products', 'products_price_nonnegative', 'check (price >= 0) not valid');
select pg_temp.add_constraint_if_missing('public.products', 'products_category_valid', $c$check (category in ('sarees', 'blouses')) not valid$c$);
select pg_temp.add_constraint_if_missing('public.products', 'products_status_valid', $c$check (status in ('in_stock', 'out_of_stock')) not valid$c$);
select pg_temp.add_constraint_if_missing('public.products', 'products_name_length', 'check (char_length(btrim(name)) between 1 and 200) not valid');
select pg_temp.add_constraint_if_missing('public.products', 'products_shades_array', $c$check (jsonb_typeof(shades) = 'array' and jsonb_typeof(shade_labels) = 'array') not valid$c$);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

create index if not exists products_created_at_idx on public.products (created_at desc);
create index if not exists products_category_active_idx on public.products (category) where deleted_at is null;

-- -----------------------------------------------------------------------------
-- 2. PRODUCT_IMAGES: file references + metadata (binaries live in Storage)
-- -----------------------------------------------------------------------------
alter table public.product_images
  add column if not exists storage_path  text,
  add column if not exists thumb_url     text,
  add column if not exists thumb_path    text,
  add column if not exists width         integer,
  add column if not exists height        integer,
  add column if not exists byte_size     integer,
  add column if not exists display_order integer not null default 0,
  add column if not exists created_at    timestamptz not null default now(),
  add column if not exists updated_at    timestamptz not null default now();

select pg_temp.uuid_default_if_uuid('product_images', 'id');
alter table public.product_images alter column display_order set default 0;

-- Foreign key to products (only if missing). NOT VALID so legacy orphans do not
-- block the migration; new rows are always checked.
do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.product_images'::regclass and c.contype = 'f' and a.attname = 'product_id'
  ) then
    begin
      alter table public.product_images
        add constraint product_images_product_id_fkey
        foreign key (product_id) references public.products (id) on delete cascade not valid;
    exception when others then
      raise notice 'Could not add product_images.product_id foreign key: %', sqlerrm;
    end;
  end if;
end $$;

do $$
begin
  create unique index if not exists product_images_product_order_uidx
    on public.product_images (product_id, display_order);
exception when others then
  raise notice 'Duplicate (product_id, display_order) rows exist; unique index skipped: %', sqlerrm;
end $$;

create index if not exists product_images_product_idx on public.product_images (product_id);

drop trigger if exists trg_product_images_updated_at on public.product_images;
create trigger trg_product_images_updated_at before update on public.product_images
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. REVIEWS: moderation workflow + review text
-- -----------------------------------------------------------------------------
alter table public.reviews
  add column if not exists quote         text,
  add column if not exists location      text,
  add column if not exists product_name  text,
  add column if not exists badge         text,
  add column if not exists category      text not null default 'connoisseur',
  add column if not exists status        text not null default 'pending',
  add column if not exists curator_reply text,
  add column if not exists is_approved   boolean not null default false,
  add column if not exists created_at    timestamptz not null default now(),
  add column if not exists updated_at    timestamptz not null default now();

select pg_temp.uuid_default_if_uuid('reviews', 'id');
alter table public.reviews alter column is_approved set default false;

-- Backfill moderation status from the legacy boolean.
update public.reviews set status = 'approved' where is_approved is true and status = 'pending';

select pg_temp.add_constraint_if_missing('public.reviews', 'reviews_rating_range', 'check (rating between 1 and 5) not valid');
select pg_temp.add_constraint_if_missing('public.reviews', 'reviews_status_valid', $c$check (status in ('pending', 'approved', 'hidden'))$c$);
select pg_temp.add_constraint_if_missing('public.reviews', 'reviews_category_valid', $c$check (category in ('bridal', 'connoisseur', 'international')) not valid$c$);
select pg_temp.add_constraint_if_missing('public.reviews', 'reviews_quote_length', 'check (quote is null or char_length(quote) between 10 and 2000) not valid');
select pg_temp.add_constraint_if_missing('public.reviews', 'reviews_name_length', 'check (customer_name is null or char_length(btrim(customer_name)) between 1 and 80) not valid');
select pg_temp.add_constraint_if_missing('public.reviews', 'reviews_reply_length', 'check (curator_reply is null or char_length(curator_reply) <= 2000) not valid');

-- Keep the legacy is_approved column consistent with status.
create or replace function public.reviews_sync_status()
returns trigger language plpgsql as $$
begin
  new.is_approved := (new.status = 'approved');
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;
  return new;
end $$;

drop trigger if exists trg_reviews_sync_status on public.reviews;
create trigger trg_reviews_sync_status before insert or update on public.reviews
  for each row execute function public.reviews_sync_status();

create index if not exists reviews_status_created_idx on public.reviews (status, created_at desc);
create index if not exists reviews_product_idx on public.reviews (product_id);

-- -----------------------------------------------------------------------------
-- 4. ORDERS / ORDER_ITEMS: indexes only (tables are not used by the app yet)
-- -----------------------------------------------------------------------------
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_items_product_idx on public.order_items (product_id);

-- -----------------------------------------------------------------------------
-- 5. ADMINISTRATORS & ROLES
-- -----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  email        text not null,
  display_name text,
  role         text not null default 'editor' check (role in ('owner', 'editor')),
  is_active    boolean not null default true,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at before update on public.admin_users
  for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and is_active);
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid() and is_active and role = 'owner');
$$;

-- Owner-only: list administrators with their last sign-in time.
create or replace function public.admin_list()
returns table (
  user_id uuid, email text, display_name text, role text, is_active boolean,
  created_at timestamptz, last_sign_in_at timestamptz
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_owner() then
    raise exception 'Only owners can view administrators' using errcode = '42501';
  end if;
  return query
    select a.user_id, a.email, a.display_name, a.role, a.is_active, a.created_at, u.last_sign_in_at
    from public.admin_users a
    left join auth.users u on u.id = a.user_id
    order by a.created_at;
end $$;

-- Owner-only: grant (or re-activate) admin access for an existing auth user.
create or replace function public.admin_grant(p_email text, p_role text, p_display_name text default null)
returns public.admin_users
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user auth.users%rowtype;
  v_row  public.admin_users;
begin
  if not public.is_owner() then
    raise exception 'Only owners can manage administrators' using errcode = '42501';
  end if;
  if p_role not in ('owner', 'editor') then
    raise exception 'Invalid role: %', p_role using errcode = '22023';
  end if;

  select * into v_user from auth.users where lower(email) = lower(btrim(p_email)) limit 1;
  if v_user.id is null then
    raise exception 'No account exists for %. Create the user under Supabase Authentication first.', p_email
      using errcode = 'P0002';
  end if;

  insert into public.admin_users (user_id, email, display_name, role, is_active, created_by)
  values (v_user.id, v_user.email, nullif(btrim(p_display_name), ''), p_role, true, auth.uid())
  on conflict (user_id) do update
    set role = excluded.role,
        is_active = true,
        display_name = coalesce(excluded.display_name, public.admin_users.display_name)
  returning * into v_row;
  return v_row;
end $$;

-- Owner-only: change role / activation. Prevents self-lockout and removing the last owner.
create or replace function public.admin_update(p_user_id uuid, p_role text, p_is_active boolean)
returns public.admin_users
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_target public.admin_users;
  v_row    public.admin_users;
begin
  if not public.is_owner() then
    raise exception 'Only owners can manage administrators' using errcode = '42501';
  end if;
  if p_role not in ('owner', 'editor') then
    raise exception 'Invalid role: %', p_role using errcode = '22023';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own role or status' using errcode = '42501';
  end if;

  select * into v_target from public.admin_users where user_id = p_user_id for update;
  if v_target.user_id is null then
    raise exception 'Administrator not found' using errcode = 'P0002';
  end if;

  if v_target.role = 'owner' and v_target.is_active and (p_role <> 'owner' or not p_is_active) then
    if not exists (
      select 1 from public.admin_users
      where role = 'owner' and is_active and user_id <> p_user_id
    ) then
      raise exception 'At least one active owner is required' using errcode = '42501';
    end if;
  end if;

  update public.admin_users set role = p_role, is_active = p_is_active
  where user_id = p_user_id
  returning * into v_row;
  return v_row;
end $$;

-- Any admin: update own display name.
create or replace function public.admin_update_profile(p_display_name text)
returns public.admin_users
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.admin_users;
begin
  if char_length(coalesce(p_display_name, '')) > 80 then
    raise exception 'Display name is too long' using errcode = '22023';
  end if;
  update public.admin_users set display_name = nullif(btrim(p_display_name), '')
  where user_id = auth.uid() and is_active
  returning * into v_row;
  if v_row.user_id is null then
    raise exception 'Not an active administrator' using errcode = '42501';
  end if;
  return v_row;
end $$;

-- -----------------------------------------------------------------------------
-- 6. AUDIT LOG (written only by triggers)
-- -----------------------------------------------------------------------------
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_id    uuid,
  actor_email text,
  action      text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  entity      text not null,
  entity_id   text,
  changes     jsonb
);
create index if not exists audit_log_occurred_idx on public.audit_log (occurred_at desc);

create or replace function public.log_audit()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_key     text := coalesce(tg_argv[0], 'id');
  v_old     jsonb;
  v_new     jsonb;
  v_changes jsonb;
  v_claims  jsonb;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_changes := v_new;
  elsif tg_op = 'DELETE' then
    v_old := to_jsonb(old);
    v_changes := v_old;
  else
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    select coalesce(jsonb_object_agg(e.key, jsonb_build_object('from', v_old -> e.key, 'to', e.value)), '{}'::jsonb)
      into v_changes
    from jsonb_each(v_new) e
    where e.key <> 'updated_at' and (v_old -> e.key) is distinct from e.value;
    if v_changes = '{}'::jsonb then
      return new;
    end if;
  end if;

  begin
    v_claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  exception when others then
    v_claims := null;
  end;

  insert into public.audit_log (actor_id, actor_email, action, entity, entity_id, changes)
  values (auth.uid(), v_claims ->> 'email', tg_op, tg_table_name,
          coalesce(v_new, v_old) ->> v_key, v_changes);

  return coalesce(new, old);
end $$;

drop trigger if exists trg_audit_products on public.products;
create trigger trg_audit_products after insert or update or delete on public.products
  for each row execute function public.log_audit('id');

drop trigger if exists trg_audit_product_images on public.product_images;
create trigger trg_audit_product_images after insert or update or delete on public.product_images
  for each row execute function public.log_audit('id');

drop trigger if exists trg_audit_reviews on public.reviews;
create trigger trg_audit_reviews after insert or update or delete on public.reviews
  for each row execute function public.log_audit('id');

drop trigger if exists trg_audit_admin_users on public.admin_users;
create trigger trg_audit_admin_users after insert or update or delete on public.admin_users
  for each row execute function public.log_audit('user_id');

-- -----------------------------------------------------------------------------
-- 7. DASHBOARD AGGREGATES (single round trip, computed from real rows)
-- -----------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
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

-- -----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.products       enable row level security;
alter table public.product_images enable row level security;
alter table public.reviews        enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.admin_users    enable row level security;
alter table public.audit_log      enable row level security;

-- Remove every existing policy on these tables (the previous ones allowed
-- anonymous users to update and delete everything).
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('products', 'product_images', 'reviews', 'orders', 'order_items', 'admin_users', 'audit_log')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Products: anyone reads live products; admins read everything and write.
create policy products_read on public.products for select to anon, authenticated
  using (deleted_at is null or public.is_admin());
create policy products_admin_insert on public.products for insert to authenticated
  with check (public.is_admin());
create policy products_admin_update on public.products for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy products_admin_delete on public.products for delete to authenticated
  using (public.is_admin());

-- Product images: readable when the product is live; admins write.
create policy product_images_read on public.product_images for select to anon, authenticated
  using (public.is_admin() or exists (
    select 1 from public.products p where p.id = product_images.product_id and p.deleted_at is null));
create policy product_images_admin_insert on public.product_images for insert to authenticated
  with check (public.is_admin());
create policy product_images_admin_update on public.product_images for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy product_images_admin_delete on public.product_images for delete to authenticated
  using (public.is_admin());

-- Reviews: public sees approved only; public may submit, but only as 'pending'.
create policy reviews_read on public.reviews for select to anon, authenticated
  using (status = 'approved' or public.is_admin());
create policy reviews_public_submit on public.reviews for insert to anon, authenticated
  with check (
    status = 'pending' and curator_reply is null and badge is null
    and quote is not null and customer_name is not null
  );
create policy reviews_admin_insert on public.reviews for insert to authenticated
  with check (public.is_admin());
create policy reviews_admin_update on public.reviews for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy reviews_admin_delete on public.reviews for delete to authenticated
  using (public.is_admin());

-- Orders: admin only (no public order flow exists yet).
create policy orders_admin_all on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy order_items_admin_all on public.order_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Admin users: you can see your own row; admins can see all. Writes go through
-- the security-definer functions above only.
create policy admin_users_read on public.admin_users for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Audit log: admins read; triggers write.
create policy audit_log_admin_read on public.audit_log for select to authenticated
  using (public.is_admin());

-- Table privileges (least privilege; RLS still applies on top).
revoke all on public.products, public.product_images, public.reviews, public.orders,
              public.order_items, public.admin_users, public.audit_log from anon, authenticated;
grant select on public.products, public.product_images, public.reviews to anon, authenticated;
grant insert on public.reviews to anon, authenticated;
grant insert, update, delete on public.products, public.product_images, public.reviews to authenticated;
grant select, insert, update, delete on public.orders, public.order_items to authenticated;
grant select on public.admin_users, public.audit_log to authenticated;

revoke all on function public.admin_list() from public, anon;
revoke all on function public.admin_grant(text, text, text) from public, anon;
revoke all on function public.admin_update(uuid, text, boolean) from public, anon;
revoke all on function public.admin_update_profile(text) from public, anon;
revoke all on function public.admin_dashboard_stats() from public, anon;
revoke all on function public.log_audit() from public, anon, authenticated;
grant execute on function public.is_admin(), public.is_owner() to anon, authenticated;
grant execute on function public.admin_list(), public.admin_grant(text, text, text),
  public.admin_update(uuid, text, boolean), public.admin_update_profile(text),
  public.admin_dashboard_stats() to authenticated;

-- -----------------------------------------------------------------------------
-- 9. STORAGE: public product image bucket, admin-only writes
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_admin_select on storage.objects;
drop policy if exists product_images_admin_insert on storage.objects;
drop policy if exists product_images_admin_update on storage.objects;
drop policy if exists product_images_admin_delete on storage.objects;

-- Public files are served from /storage/v1/object/public/... without a select
-- policy, so anonymous users cannot list the bucket.
create policy product_images_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin()
              and (storage.foldername(name))[1] = 'products');
create policy product_images_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());
create policy product_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

-- -----------------------------------------------------------------------------
-- 10. REALTIME (storefront refreshes when the catalog changes)
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['products', 'product_images', 'reviews'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

commit;

-- Next step: run supabase/bootstrap_owner.sql to make your login an owner.

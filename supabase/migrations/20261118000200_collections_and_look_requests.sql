-- =============================================================================
-- Collections on products + "Complete your look" requests
-- =============================================================================
-- Safe to run more than once. Does not delete or rewrite any existing data.
--
--   1. products.collections  text[]  : slugs of the Craft / Mood / Season /
--      Occasion collections a product belongs to (ticked in the admin form).
--   2. look_requests                 : requests from the storefront's
--      "Wanna help complete your look?" form. Anyone may submit one;
--      only administrators can read, update or delete them.
-- =============================================================================

begin;

-- 1. Collections ---------------------------------------------------------------
alter table public.products
  add column if not exists collections text[] not null default '{}';

create index if not exists products_collections_gin on public.products using gin (collections);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_collections_size' and conrelid = 'public.products'::regclass) then
    alter table public.products
      add constraint products_collections_size check (cardinality(collections) <= 40);
  end if;
end $$;

-- 2. Look requests ---------------------------------------------------------------
create table if not exists public.look_requests (
  id            uuid primary key default gen_random_uuid(),
  -- text on purpose: works whether products.id is uuid or text, and keeps the
  -- request even if the product is later removed.
  product_id    text,
  product_name  text        not null,
  items         text[]      not null default '{}',
  customer_name text        not null,
  phone         text        not null,
  email         text,
  note          text,
  status        text        not null default 'new',
  created_at    timestamptz not null default now(),
  constraint look_requests_status_valid  check (status in ('new', 'done')),
  constraint look_requests_name_length   check (char_length(btrim(customer_name)) between 1 and 80),
  constraint look_requests_phone_length  check (char_length(phone) between 7 and 20),
  constraint look_requests_product_name  check (char_length(product_name) between 1 and 200),
  constraint look_requests_email_length  check (email is null or char_length(email) <= 120),
  constraint look_requests_note_length   check (note is null or char_length(note) <= 500),
  constraint look_requests_items_size    check (cardinality(items) between 1 and 6)
);

create index if not exists look_requests_status_created_idx on public.look_requests (status, created_at desc);

alter table public.look_requests enable row level security;

drop policy if exists look_requests_public_submit on public.look_requests;
drop policy if exists look_requests_admin_read    on public.look_requests;
drop policy if exists look_requests_admin_update  on public.look_requests;
drop policy if exists look_requests_admin_delete  on public.look_requests;

-- Visitors can only create requests in the 'new' state.
create policy look_requests_public_submit on public.look_requests for insert to anon, authenticated
  with check (status = 'new');
create policy look_requests_admin_read on public.look_requests for select to authenticated
  using (public.is_admin());
create policy look_requests_admin_update on public.look_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy look_requests_admin_delete on public.look_requests for delete to authenticated
  using (public.is_admin());

revoke all on public.look_requests from anon, authenticated;
grant insert on public.look_requests to anon, authenticated;
grant select, update, delete on public.look_requests to authenticated;

commit;

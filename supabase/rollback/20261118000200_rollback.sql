-- Reverts 20261118000200_collections_and_look_requests.sql.
-- WARNING: this permanently deletes every look request and every product's
-- collection tags. Export them first if you need them.

begin;

drop table if exists public.look_requests;

drop index if exists public.products_collections_gin;
alter table public.products drop constraint if exists products_collections_size;
alter table public.products drop column if exists collections;

commit;

-- =============================================================================
-- Reviews: tolerate legacy columns left over from the original table
-- =============================================================================
-- The original reviews table has a NOT NULL "review_content" column. The app
-- stores the review text in "quote", so inserts failed with error 23502.
--
-- This script (safe to run more than once, does not delete any data):
--   1. copies existing review_content into quote where quote is empty,
--   2. keeps review_content and quote in sync from now on,
--   3. drops NOT NULL on any other legacy column the app does not fill in.
-- =============================================================================

begin;

do $$
declare
  r record;
begin
  -- 1. Backfill review text for rows created before the migration.
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'reviews' and column_name = 'review_content') then
    execute 'update public.reviews set quote = review_content where quote is null and review_content is not null';
  end if;

  -- 3. Relax every other NOT NULL column that has no default and is not written by the app.
  for r in
    select column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'reviews'
      and is_nullable = 'NO'
      and column_default is null
      and column_name not in ('id', 'customer_name', 'quote', 'rating')
      and coalesce(is_identity, 'NO') = 'NO'
  loop
    execute format('alter table public.reviews alter column %I drop not null', r.column_name);
    raise notice 'Dropped NOT NULL on reviews.%', r.column_name;
  end loop;
end $$;

-- 2. Keep the legacy text column in step with "quote" (only when it exists).
create or replace function public.reviews_sync_legacy_content()
returns trigger language plpgsql as $$
begin
  new.review_content := coalesce(new.quote, new.review_content);
  new.quote := coalesce(new.quote, new.review_content);
  return new;
end $$;

drop trigger if exists trg_reviews_sync_legacy_content on public.reviews;

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'reviews' and column_name = 'review_content') then
    create trigger trg_reviews_sync_legacy_content before insert or update on public.reviews
      for each row execute function public.reviews_sync_legacy_content();
  end if;
end $$;

commit;

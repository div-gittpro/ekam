-- =============================================================================
-- Home page banner slides (the arch image in the hero)
-- =============================================================================
-- Admins upload, order, hide and remove slides in Admin -> Home banner.
-- Visitors can read active slides only. Safe to run more than once.
-- =============================================================================

begin;

create table if not exists public.hero_slides (
  id            uuid primary key default gen_random_uuid(),
  image_url     text        not null,
  storage_path  text,
  alt           text        not null default '',
  caption       text        not null default '',
  display_order integer     not null default 0,
  is_active     boolean     not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint hero_slides_alt_length     check (char_length(alt) <= 200),
  constraint hero_slides_caption_length check (char_length(caption) <= 60)
);

create index if not exists hero_slides_order_idx on public.hero_slides (display_order);

drop trigger if exists trg_hero_slides_updated_at on public.hero_slides;
create trigger trg_hero_slides_updated_at before update on public.hero_slides
  for each row execute function public.set_updated_at();

alter table public.hero_slides enable row level security;

drop policy if exists hero_slides_read         on public.hero_slides;
drop policy if exists hero_slides_admin_insert on public.hero_slides;
drop policy if exists hero_slides_admin_update on public.hero_slides;
drop policy if exists hero_slides_admin_delete on public.hero_slides;

create policy hero_slides_read on public.hero_slides for select to anon, authenticated
  using (is_active or public.is_admin());
create policy hero_slides_admin_insert on public.hero_slides for insert to authenticated
  with check (public.is_admin());
create policy hero_slides_admin_update on public.hero_slides for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy hero_slides_admin_delete on public.hero_slides for delete to authenticated
  using (public.is_admin());

revoke all on public.hero_slides from anon, authenticated;
grant select on public.hero_slides to anon, authenticated;
grant insert, update, delete on public.hero_slides to authenticated;

-- Admins may now also upload into the hero/ folder of the existing image bucket.
drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin()
              and (storage.foldername(name))[1] in ('products', 'hero'));

commit;

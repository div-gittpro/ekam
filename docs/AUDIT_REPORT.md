# Technical audit: House of Ekam (18 Nov 2026)

## Architecture found

* React 19 + Vite 8 SPA, Tailwind 4. No backend server, no API routes, no background jobs, no deployment config beyond AI Studio defaults.
* Supabase project `tdunpxpusjiymkahopbb`: Postgres (`products`, `product_images`, `reviews`, `orders`, `order_items`), Auth (email enabled, sign-ups open), no Storage buckets.
* All data access happened in the browser through the publishable key, so Row Level Security is the only real "backend".

Live schema was probed read-only with the publishable key. The `products` table had only `id, name, description, price, category, fabric, color, status, created_at, updated_at` (1 row). The code expected roughly 20 more columns.

## Findings by severity

### Critical

| # | Problem | Root cause | Fix |
|---|---|---|---|
| C1 | Anyone on the internet could update or delete every product, review, order and order item (confirmed with no-op PATCH/DELETE requests as anon). | RLS policies `USING (true) WITH CHECK (true)` for `public`, plus `GRANT ALL` to anon. | Migration drops those policies; public can only read live products/images and approved reviews and submit *pending* reviews. All writes require an active admin (`is_admin()`). Table grants reduced to least privilege. |
| C2 | Admin login was fake. Credentials `admin@ekambanaras.com / ekam1948` were hardcoded, printed on the login page with a "Quick Fill" button, and any email in a 3-address allow-list worked with the default password. The "session" was a JSON object in localStorage that anyone could forge. "Change password" saved the new password in plaintext in localStorage. | Client-side-only auth. | Supabase Auth (email/password), admin authorization in the database (`admin_users`, roles `owner` / `editor`), password reset, password change with re-verification, sign-out of other devices. Old localStorage credentials are purged on load. |
| C3 | Product images, bestseller/new-arrival flags, stock status, sub-category and availability notes were never saved to the database, although the UI reported "synced to Supabase". | `upsertWithSchemaFallback` silently removed every column missing from the table and reported success. | Removed. Migration adds the columns. Writes now fail loudly with a clear message. |
| C4 | Images were stored as base64 data URLs in localStorage (5 MB quota), so saves silently failed once a few photos were added, and photos existed only in one browser. | No storage architecture. | `product-images` bucket (public read, admin-only write, 5 MB, WebP/JPEG/PNG). Client re-encodes to WebP 1600 px + 600 px thumbnail, unique paths `products/<id>/<uuid>.webp`, metadata in `product_images`. Replace/remove clean up old files; failed DB writes remove the new upload. |

### High

| # | Problem | Fix |
|---|---|---|
| H1 | Storefront reviews were saved only in the visitor's own browser and auto-approved; nobody else ever saw them. | Reviews are inserted into the database as `pending` (enforced by RLS) and appear after an admin publishes them. |
| H2 | Live `reviews` table has no text column; admin review writes lost the review text. | Migration adds `quote`, `location`, `product_name`, `badge`, `category`, `status`, `curator_reply`. `is_approved` kept in sync by trigger. |
| H3 | Deletes removed items locally while DB errors were ignored, so products "came back" on reload; hard delete would also break order history. | Soft delete (`deleted_at`) with Archive/Restore; permanent delete only for archived items and blocked by the order FK. |
| H4 | Runtime "Connect Supabase" dialog stored a URL/key in localStorage that overrode the build config, and showed SQL that grants public write access. | Removed; configuration via `VITE_` env only. |
| H5 | Stock-note field sent one upsert per keystroke (request flood, out-of-order writes). "Sync all" pushed the browser cache over newer DB data. | Edits are saved once on submit; optimistic concurrency on `updated_at` rejects stale writes. |
| H6 | Category `new-arrivals` products never appeared on the New Arrivals page (filtered by flag) nor in Sarees. | New arrival / bestseller are flags; category is `sarees` or `blouses`. Migration converts existing rows. |

### Medium

* No audit trail: added `audit_log` written by triggers (actor, action, changed fields) and an Activity log page.
* No pagination/sorting/server-side search in admin; everything was filtered in memory. Now server-side with sanitised search input.
* No validation of price (NaN, negatives), lengths or colours. Added client validation plus DB CHECK constraints.
* Realtime handlers ignored empty results, so deleting the last product never updated the storefront. Fixed and debounced.
* Cart quantity update mutated React state; cart showed broken `<img>` for products without photos; duplicate React keys for repeated shades; products with no shades could not be added cleanly. Fixed.
* Public empty state showed "Add Product in Admin" to customers. Removed.
* Products table empty-state `colSpan` mismatch, duplicate "Sync" buttons, duplicated stock counts across tabs, "Synced with storefront" label shown regardless of status. Replaced by the new admin UI.

### Low

* Unused dependencies: `@google/genai`, `express`, `dotenv`, `motion`, `tsx`, `esbuild`, `autoprefixer`, `@types/express`. Removed. Build tools moved to devDependencies.
* `__dirname` in `vite.config.ts` (unsupported by Vite's native config loader). Fixed.
* Admin code was downloaded by every storefront visitor. Now lazy-loaded (88 kB chunk on `#admin` only).

## Database changes (migration `20261118000000`)

Non-destructive: no DROP TABLE/COLUMN, no DELETE. Snapshot of all five tables in `backup_20261118` first. Single transaction, safe to re-run.

* `products`: + `sub_category, tag, alt, weave_type, shades, shade_labels, is_bestseller, is_new_arrival, availability_note, deleted_at`; defaults; CHECKs (price ≥ 0, category, status, name length, array shape); `updated_at` trigger; indexes.
* `product_images`: + `storage_path, thumb_url, thumb_path, width, height, byte_size, updated_at`; FK to products (cascade); unique `(product_id, display_order)`.
* `reviews`: moderation columns, CHECKs (rating 1–5, status, lengths), status/is_approved sync trigger, indexes.
* New: `admin_users`, `audit_log`; functions `is_admin, is_owner, admin_list, admin_grant, admin_update, admin_update_profile, admin_dashboard_stats, log_audit`.
* RLS rewritten on all seven tables; storage bucket + policies; realtime publication.

## Verification performed

* `tsc --noEmit`: 0 errors. `vite build`: succeeds.
* Migration executed in PGlite (Postgres 17 in WASM) against a replica of the live schema with Supabase `auth`/`storage` stubs: **63/63 checks passed**, including idempotent re-run, backup, data normalisation, anon/non-admin/editor/owner/deactivated permission matrix, constraint enforcement, optimistic concurrency, audit logging, storage path policy, FK protection of order history, and the rollback script.
* Real service modules bundled with the production env and run against the live project (read-only): **21/21 passed** (pre-migration storefront fallback, schema-outdated detection in admin, mapping, validation, CSV escaping).
* Bundle scan: no hardcoded credentials or secret keys.

Not verified (needs the migration applied and a browser): image upload/replace/delete against real Storage, login/logout and password reset emails, realtime updates, responsive layouts. These should be checked manually after deployment using the checklist below.

## Remaining issues (need a business decision)

1. **Checkout is not real.** "Proceed to Checkout" shows "Order confirmed" and empties the cart, but nothing is saved or charged. The `orders` tables are unused. Needs a decision on payment provider, address capture and order workflow.
2. Newsletter sign-up, styling-consultation booking and "Notify when available" show success toasts but store nothing.
3. Storefront text contains certification numbers (`GI #VNS-2026`, `Silk Mark #SM-9941`) that should be confirmed as genuine.
4. Public review submission has no CAPTCHA or rate limit. RLS forces them to `pending`, so spam cannot reach the store, but it can fill the moderation queue. Options: Supabase Auth CAPTCHA/Turnstile with an Edge Function, or a per-IP limit at the edge.
5. Main bundle is 540 kB (147 kB gzip), mostly React + supabase-js + icons. Acceptable; can be split further if needed.
6. `bun.lock` is now stale (npm `package-lock.json` was generated). Delete it if you use npm, or run `bun install` to refresh it.

## Post-deployment checklist

1. Run the migration, create the owner user, run `bootstrap_owner.sql`, disable public sign-ups, set Site URL.
2. Sign in at `/#admin`. Open **Account**: if the "Data saved only in this browser" card appears, click **Import into database** (do this in the browser that was used for the old admin panel).
3. Edit the existing product, upload a photo, save; confirm it appears on the storefront and in the Storage bucket. Replace it and confirm the old file is gone.
4. Submit a review on the storefront; confirm it is pending in admin, publish it, confirm it shows on the store.
5. Confirm that the Activity log shows these actions.

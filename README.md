# House of Ekam: storefront and admin

React 19 + Vite single-page app. Supabase provides the database (Postgres with Row Level Security), authentication, file storage and realtime updates. There is no separate backend server: every access rule is enforced inside the database.

```
src/
  App.tsx              storefront (lazy-loads the admin panel on #admin)
  components/          storefront components
  admin/               admin panel (login, dashboard, products, reviews, administrators, activity log, account)
  services/            all database / storage access (products, images, reviews, admin, legacy import)
  lib/                 Supabase client, validation, formatting, CSV, catalogue constants
supabase/
  migrations/          schema, RLS policies, functions, storage bucket (run once)
  bootstrap_owner.sql  makes your login the first store owner
  rollback/            reverts the migration
```

## 1. Configure

Copy `.env.example` to `.env.local` and set:

```
VITE_SUPABASE_URL="https://<project-ref>.supabase.co"
VITE_SUPABASE_ANON_KEY="sb_publishable_..."
```

Optional: set `VITE_ADMIN_WHATSAPP` to the store's WhatsApp number with country code (digits only, e.g. `919820000000`). With it, the confirmation under a saree offers a "Send on WhatsApp" button that opens a ready-written message to that number. Without it the request is still saved and shown under Admin, Look requests.

Only use the publishable (anon) key. Never put the secret/service-role key in a `VITE_` variable.

## 2. Migrate the database (once)

1. Open `supabase/migrations/20261118000000_harden_schema_rls_storage.sql` in your editor, copy its **entire contents**, then in Supabase Dashboard → SQL Editor paste them and click **Run**. (Pasting the file path itself gives `syntax error at or near "supabase"`.)
   Then do the same with `supabase/migrations/20261118000100_reviews_legacy_columns.sql` (fixes "null value in column review_content" when saving reviews).
 Then also run `supabase/migrations/20261118000200_collections_and_look_requests.sql` (adds the Craft / Mood / Season / Occasion collections on products and the table for the storefront's "complete your look" requests).
 Then run `supabase/migrations/20261118000300_product_drafts.sql` (adds draft products, used by Admin, Products, **Bulk add**: drop many photos at once and each becomes a draft product that stays hidden from the store until you add the real details and publish it).
   Then run `supabase/migrations/20261118000400_hero_slides.sql` (adds Admin, **Home banner**: the photos that rotate every 5 seconds in the arch on the home page).
   Then run `supabase/migrations/20261118000500_checkout_orders.sql` (saves each checkout as an order and adds order count and revenue to the dashboard).
 Then run `supabase/migrations/20261118000600_shipping_charges.sql` (adds shipping to orders: free from Rs 1,999, otherwise Rs 99 to Bihar/Jharkhand and Rs 149 elsewhere).
   The first file copies the existing tables into a `backup_20261118` schema, runs in a single transaction, and does not drop or delete anything.
2. Authentication → Users → **Add user** (email + strong password, tick *Auto Confirm User*).
3. Edit the email in `supabase/bootstrap_owner.sql`, then copy its contents into the SQL Editor and run them. That account is now the store owner.
4. Recommended: Authentication → Sign In / Providers → turn off **Allow new users to sign up**.
5. Authentication → URL Configuration → set **Site URL** to the deployed store URL (needed for password-reset emails).
 Also add the address you open the site on (for example `http://localhost:3000/**` while developing, and your real domain later) under **Redirect URLs**. A reset link only returns to the site if its address is on that list; otherwise Supabase sends people to the Site URL instead.
 Recommended, so the reset link survives e-mail link scanners: Authentication -> Emails -> **Reset password** template. Replace the default link (`{{ .ConfirmationURL }}`) with `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery">Reset password</a>`. The link then opens a page with a **Continue** button, and the one-time token is only used when someone presses it. Scanners that open links automatically (some mail providers do) use up the default link first, which shows as "This password reset link has expired or was already used".

Until step 1 is done the storefront still shows products, but the admin panel reports that the schema is out of date.

## 3. Run and build

```
npm install
npm run dev        # http://localhost:3000
npm run build      # type-check + production build into dist/
npm run lint       # type-check only
```

On Windows, if the project path contains `&`, npm's script shims fail. Run the tools directly:

```
node node_modules/typescript/bin/tsc --noEmit -p .
node node_modules/vite/bin/vite.js build
```

## 4. Admin panel

Open `/#admin` and sign in with the owner account.

* **Dashboard**: live counts from the database (`admin_dashboard_stats()`), items needing attention, latest pending reviews, recent activity.
* **Products**: server-side search, filters, sorting and pagination; bulk stock/flag changes; archive (soft delete) and restore; permanent delete for archived products; CSV export. Photos are converted to WebP (1600 px plus a 600 px thumbnail) and stored in the `product-images` bucket.
* **Reviews**: storefront submissions arrive as *pending*; publish, hide, edit, reply, delete, bulk actions, CSV export.
* **Administrators** (owners only): add an existing Supabase user as owner or editor, change roles, deactivate/reactivate. The database prevents removing the last owner and changing your own role.
* **Activity log**: every insert/update/delete on products, images, reviews and administrators, written by database triggers.
* **Account**: display name, password change, sign out other devices, and a one-time import of data that the previous app version kept only in the browser.

## 5. Rolling back

`supabase/rollback/20261118000000_rollback.sql` removes the new policies, functions and tables and restores the previous (public read/write) access. Section 3 of that file restores row data from `backup_20261118`.

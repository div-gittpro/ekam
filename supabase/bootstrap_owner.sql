-- =============================================================================
-- Make an existing Supabase Auth user the first store owner.
-- =============================================================================
-- 1. Supabase Dashboard -> Authentication -> Users -> "Add user" -> "Create new user".
--    Enter the email and a strong password, tick "Auto Confirm User".
-- 2. Replace the email below and run this script in the SQL Editor.
-- 3. Recommended: Authentication -> Sign In / Providers -> disable "Allow new users to sign up".
--    (Sign-ups cannot reach admin data anyway, but there is no reason to allow them.)
-- =============================================================================

insert into public.admin_users (user_id, email, display_name, role, is_active)
select id, email, 'Store Owner', 'owner', true
from auth.users
where lower(email) = lower('houseofekam2026@gmail.com')   -- <-- change this
on conflict (user_id) do update set role = 'owner', is_active = true;

-- Verify (should return one row):
select user_id, email, role, is_active from public.admin_users;

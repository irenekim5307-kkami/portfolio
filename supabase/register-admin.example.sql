-- Run in the Supabase SQL Editor after creating the account in Authentication → Users.
-- Replace the placeholder with the UUID of that account.
insert into public.portfolio_admins (user_id)
values ('REPLACE_WITH_AUTH_USER_UUID'::uuid)
on conflict (user_id) do nothing;

-- Users who signed up before 0001 ran have no profile row (the trigger that
-- creates one did not exist yet). Create the missing rows. Safe to run again.
insert into public.profiles (id, display_name)
select u.id, coalesce(u.raw_user_meta_data->>'name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

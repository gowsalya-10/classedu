-- Function to validate email domain
create or replace function public.validate_email_domain()
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  allowed_domain text;
  user_email text;
begin
  -- Get the allowed domain from an environment variable or settings table
  -- For now, we'll use a placeholder that will be set during deployment
  allowed_domain := current_setting('app.allowed_email_domain', true);

  -- If no domain is set, allow all (development mode)
  if allowed_domain is null or allowed_domain = '' then
    return true;
  end if;

  -- Get the user's email from the auth.users table
  select email into user_email
  from auth.users
  where id = auth.uid();

  -- Check if email ends with the allowed domain (case-insensitive)
  if user_email is null then
    return false;
  end if;

  return lower(user_email) like '%' || lower(allowed_domain);
end;
$$;

-- Domain validation helper
--
-- This function is intentionally NOT attached to a trigger.
--
-- Why: Supabase Auth login happens inside auth.users via the Supabase Auth
-- service, not via a plain INSERT that an application-level trigger can
-- intercept. The function signature RETURNS boolean is also incompatible
-- with a DML trigger (which requires RETURNS trigger). Attempting to fire
-- this as a trigger on auth.users would require superuser access that the
-- migration runner does not have, and would still not block an OAuth login
-- that has already been issued a session by the Auth service.
--
-- The authoritative domain enforcement is performed in the application:
--   src/app/auth/callback/route.ts calls isAllowedEmailDomain() immediately
--   after exchangeCodeForSession(), revokes the session if the domain is
--   wrong, and redirects the user to the sign-in page with an error.
--
-- This function is kept here as a reusable SQL helper (e.g., for RLS
-- policies on future tables that need a per-row domain check) and as
-- documentation of the intended database-layer guard.
--
-- To use it in an RLS policy:
--   CREATE POLICY "Restrict by domain"
--     ON public.some_table FOR SELECT
--     USING (public.validate_email_domain());

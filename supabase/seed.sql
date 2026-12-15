-- Seed script for development/testing
-- This creates one class, one staff user, one representative, and two students

-- Insert a default class
insert into public.classes (id, name, term)
values (
  '00000000-0000-0000-0000-000000000001',
  'Computer Science - 2026',
  'Odd Semester 2026-27'
)
on conflict (id) do nothing;

-- Note: User accounts in auth.users must be created via Supabase Auth
-- The profiles will be created automatically by the trigger
-- For development, you can create test users in the Supabase dashboard
-- or use the following email addresses with test-mode sign-in:

-- Staff user: staff@sece.ac.in
-- Representative: rep@sece.ac.in
-- Student 1: student1@sece.ac.in
-- Student 2: student2@sece.ac.in

-- After creating the auth users, insert their memberships:
-- These will be inserted by the application's join logic on first sign-in
-- or can be manually inserted for testing:

-- Staff membership
insert into public.class_members (class_id, user_id, role)
select '00000000-0000-0000-0000-000000000001', id, 'staff'
from auth.users
where email = 'staff@sece.ac.in'
on conflict (class_id, user_id) do nothing;

-- Representative membership
insert into public.class_members (class_id, user_id, role)
select '00000000-0000-0000-0000-000000000001', id, 'representative'
from auth.users
where email = 'rep@sece.ac.in'
on conflict (class_id, user_id) do nothing;

-- Student memberships
insert into public.class_members (class_id, user_id, role)
select '00000000-0000-0000-0000-000000000001', id, 'student'
from auth.users
where email = 'student1@sece.ac.in'
on conflict (class_id, user_id) do nothing;

insert into public.class_members (class_id, user_id, role)
select '00000000-0000-0000-0000-000000000001', id, 'student'
from auth.users
where email = 'student2@sece.ac.in'
on conflict (class_id, user_id) do nothing;

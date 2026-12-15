-- Create role enum
create type public.role_enum as enum ('staff', 'representative', 'student');

-- Create class_members table
create table public.class_members (
  class_id uuid references public.classes(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  role public.role_enum not null default 'student',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (class_id, user_id)
);

-- Enable RLS
alter table public.class_members enable row level security;

-- Policies (minimal for now - clients cannot write)
create policy "Users can view own memberships"
  on public.class_members for select
  using (auth.uid() = user_id);

create policy "No direct inserts from clients"
  on public.class_members for insert
  with check (false);

create policy "No direct updates from clients"
  on public.class_members for update
  with check (false);

create policy "No direct deletes from clients"
  on public.class_members for delete
  with check (false);

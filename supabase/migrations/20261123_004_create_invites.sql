-- Create invites table
create table public.invites (
  id uuid default gen_random_uuid() primary key,
  email text not null,
  class_id uuid references public.classes(id) on delete cascade not null,
  role public.role_enum not null,
  invited_by uuid references public.profiles(id) on delete set null not null,
  accepted_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (email, class_id)
);

-- Enable RLS
alter table public.invites enable row level security;

-- Policies (minimal for now - clients cannot write)
create policy "No direct inserts from clients"
  on public.invites for insert
  with check (false);

create policy "No direct updates from clients"
  on public.invites for update
  with check (false);

create policy "No direct deletes from clients"
  on public.invites for delete
  with check (false);

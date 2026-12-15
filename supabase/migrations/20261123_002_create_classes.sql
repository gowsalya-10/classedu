-- Create classes table
create table public.classes (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  term text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table public.classes enable row level security;

-- Policies (minimal for now)
create policy "Authenticated users can view classes"
  on public.classes for select
  using (auth.role() = 'authenticated');

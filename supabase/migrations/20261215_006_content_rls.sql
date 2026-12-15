-- Day 3: content tables and database-enforced access rules.

create type public.announcement_priority_enum as enum ('urgent', 'normal', 'low');
create type public.announcement_status_enum as enum ('draft', 'published', 'archived');
create type public.suggestion_kind_enum as enum ('new', 'correction');
create type public.suggestion_status_enum as enum ('pending', 'approved', 'declined');

create table public.announcement_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default timezone('utc', now())
);

insert into public.announcement_categories (id, name)
values
  ('00000000-0000-0000-0000-000000000101', 'Hackathons'),
  ('00000000-0000-0000-0000-000000000102', 'Careers'),
  ('00000000-0000-0000-0000-000000000103', 'General')
on conflict (name) do nothing;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  category_id uuid not null references public.announcement_categories(id),
  title text not null,
  body text not null,
  priority public.announcement_priority_enum not null default 'normal',
  deadline_at timestamptz,
  expires_at timestamptz,
  status public.announcement_status_enum not null default 'draft',
  pinned boolean not null default false,
  is_official boolean not null default true,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (id, class_id)
);

create index announcements_class_status_created_idx
  on public.announcements (class_id, status, created_at desc);

create table public.announcement_versions (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  version_number integer not null,
  snapshot jsonb not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (announcement_id, version_number)
);

create index announcement_versions_class_created_idx
  on public.announcement_versions (class_id, created_at desc);

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  submitted_by uuid not null references public.profiles(id) on delete cascade,
  kind public.suggestion_kind_enum not null,
  target_announcement_id uuid references public.announcements(id) on delete set null,
  title text not null,
  body text not null,
  link text,
  status public.suggestion_status_enum not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint suggestions_target_kind_check check (
    (kind = 'new' and target_announcement_id is null)
    or (kind = 'correction')
  )
);

create index suggestions_class_status_created_idx
  on public.suggestions (class_id, status, created_at desc);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index audit_log_class_created_idx
  on public.audit_log (class_id, created_at desc);

-- These SECURITY DEFINER helpers read class_members as its owner, avoiding
-- recursive RLS evaluation when a policy checks the caller's class role.
create or replace function public.is_class_member(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.class_members as membership
    where membership.class_id = p_class_id
      and membership.user_id = (select auth.uid())
  );
$$;

create or replace function public.class_role(p_class_id uuid)
returns public.role_enum
language sql
stable
security definer
set search_path = ''
as $$
  select membership.role
  from public.class_members as membership
  where membership.class_id = p_class_id
    and membership.user_id = (select auth.uid())
  limit 1;
$$;

create or replace function public.is_staff(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.class_role(p_class_id) = 'staff'::public.role_enum;
$$;

create or replace function public.can_publish(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.class_role(p_class_id) in (
    'staff'::public.role_enum,
    'representative'::public.role_enum
  );
$$;

revoke all on function public.is_class_member(uuid) from public, anon;
revoke all on function public.class_role(uuid) from public, anon;
revoke all on function public.is_staff(uuid) from public, anon;
revoke all on function public.can_publish(uuid) from public, anon;
grant execute on function public.is_class_member(uuid) to authenticated;
grant execute on function public.class_role(uuid) to authenticated;
grant execute on function public.is_staff(uuid) to authenticated;
grant execute on function public.can_publish(uuid) to authenticated;

create or replace function public.set_announcement_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

create or replace function public.record_announcement_history_and_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  next_version integer;
  audit_action text;
begin
  if tg_op = 'UPDATE' then
    select coalesce(max(version_number), 0) + 1
      into next_version
      from public.announcement_versions
      where announcement_id = old.id;

    insert into public.announcement_versions (
      announcement_id,
      class_id,
      version_number,
      snapshot,
      changed_by
    ) values (
      old.id,
      old.class_id,
      next_version,
      to_jsonb(old),
      (select auth.uid())
    );

    if new.status = 'published' and old.status <> 'published' then
      audit_action := 'publish';
    elsif new.status = 'archived' and old.status <> 'archived' then
      audit_action := 'archive';
    else
      audit_action := 'edit';
    end if;
  elsif tg_op = 'INSERT' and new.status = 'published' then
    audit_action := 'publish';
  else
    return new;
  end if;

  insert into public.audit_log (
    class_id,
    actor_id,
    action,
    entity,
    entity_id,
    details
  ) values (
    new.class_id,
    (select auth.uid()),
    audit_action,
    'announcement',
    new.id,
    jsonb_build_object(
      'from_status', case when tg_op = 'UPDATE' then old.status else null end,
      'to_status', new.status
    )
  );

  return new;
end;
$$;

revoke all on function public.set_announcement_updated_at() from public, anon, authenticated;
revoke all on function public.record_announcement_history_and_audit() from public, anon, authenticated;

create trigger announcements_set_updated_at
  before update on public.announcements
  for each row execute function public.set_announcement_updated_at();

create trigger announcements_history_and_audit
  after insert or update on public.announcements
  for each row execute function public.record_announcement_history_and_audit();

alter table public.announcement_categories enable row level security;
alter table public.announcements enable row level security;
alter table public.announcement_versions enable row level security;
alter table public.suggestions enable row level security;
alter table public.audit_log enable row level security;

revoke all on table public.announcement_categories from public, anon, authenticated;
revoke all on table public.announcements from public, anon, authenticated;
revoke all on table public.announcement_versions from public, anon, authenticated;
revoke all on table public.suggestions from public, anon, authenticated;
revoke all on table public.audit_log from public, anon, authenticated;

grant select on table public.announcement_categories to authenticated;
grant select, insert, delete on table public.announcements to authenticated;
grant update (
  category_id,
  title,
  body,
  priority,
  deadline_at,
  expires_at,
  status,
  pinned
) on table public.announcements to authenticated;
grant select on table public.announcement_versions to authenticated;
grant select, insert on table public.suggestions to authenticated;
grant update (status, reviewed_by, reviewed_at) on table public.suggestions to authenticated;
grant select on table public.audit_log to authenticated;

create policy "Class members can read announcement categories"
  on public.announcement_categories for select
  to authenticated
  using (
    exists (
      select 1
      from public.class_members as membership
      where membership.user_id = (select auth.uid())
    )
  );

create policy "Class members read published announcements and publishers read all"
  on public.announcements for select
  to authenticated
  using (
    public.is_class_member(class_id)
    and (status = 'published' or public.can_publish(class_id))
  );

create policy "Staff and representatives create announcements"
  on public.announcements for insert
  to authenticated
  with check (
    public.can_publish(class_id)
    and created_by = (select auth.uid())
  );

create policy "Staff and representatives edit announcements"
  on public.announcements for update
  to authenticated
  using (public.can_publish(class_id))
  with check (public.can_publish(class_id));

create policy "Only staff delete announcements"
  on public.announcements for delete
  to authenticated
  using (public.is_staff(class_id));

create policy "Publishers read announcement versions"
  on public.announcement_versions for select
  to authenticated
  using (public.can_publish(class_id));

create policy "Students submit their own pending suggestions"
  on public.suggestions for insert
  to authenticated
  with check (
    public.class_role(class_id) = 'student'::public.role_enum
    and submitted_by = (select auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and (
      target_announcement_id is null
      or exists (
        select 1
        from public.announcements as announcement
        where announcement.id = target_announcement_id
          and announcement.class_id = suggestions.class_id
      )
    )
  );

create policy "Students read their own suggestions and publishers read their class"
  on public.suggestions for select
  to authenticated
  using (
    (
      submitted_by = (select auth.uid())
      and public.is_class_member(class_id)
    )
    or public.can_publish(class_id)
  );

create policy "Staff and representatives review pending suggestions"
  on public.suggestions for update
  to authenticated
  using (
    public.can_publish(class_id)
    and status = 'pending'
  )
  with check (
    public.can_publish(class_id)
    and status in ('approved', 'declined')
    and reviewed_by = (select auth.uid())
    and reviewed_at is not null
  );

create policy "Only staff read audit log"
  on public.audit_log for select
  to authenticated
  using (public.is_staff(class_id));

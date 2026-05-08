-- Band Manager schema (prefixed with bm_ to avoid conflicts with other apps)

create extension if not exists "pgcrypto";

-- Tables ----------------------------------------------------------------
create table if not exists public.bm_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  instrument text,
  created_at timestamptz not null default now()
);

create table if not exists public.bm_bands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.bm_memberships (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  user_id uuid not null references public.bm_profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member')),
  created_at timestamptz not null default now(),
  unique (band_id, user_id)
);

create table if not exists public.bm_invitations (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  email text not null,
  token text unique not null default encode(gen_random_bytes(24),'hex'),
  role text not null default 'member',
  invited_by uuid references public.bm_profiles(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.bm_events (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  title text not null,
  kind text not null default 'rehearsal'
    check (kind in ('rehearsal','live','recording','meeting','other')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  notes text,
  created_by uuid references public.bm_profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.bm_attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.bm_events(id) on delete cascade,
  user_id uuid not null references public.bm_profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('yes','no','maybe','pending')),
  note text,
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create table if not exists public.bm_transactions (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  occurred_on date not null default current_date,
  kind text not null check (kind in ('income','expense')),
  category text,
  description text,
  amount numeric(12,2) not null check (amount >= 0),
  paid_by uuid references public.bm_profiles(id),
  split_among uuid[] not null default '{}',
  created_by uuid references public.bm_profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.bm_tasks (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  title text not null,
  description text,
  assignee_id uuid references public.bm_profiles(id),
  due_date date,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  created_by uuid references public.bm_profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.bm_songs (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  title text not null,
  artist text,
  duration_seconds int,
  song_key text,
  bpm int,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.bm_setlists (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bm_bands(id) on delete cascade,
  event_id uuid references public.bm_events(id) on delete set null,
  name text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.bm_setlist_songs (
  id uuid primary key default gen_random_uuid(),
  setlist_id uuid not null references public.bm_setlists(id) on delete cascade,
  song_id uuid not null references public.bm_songs(id) on delete cascade,
  position int not null,
  unique (setlist_id, position)
);

-- Helper functions ------------------------------------------------------
create or replace function public.bm_is_band_member(b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.bm_memberships
    where band_id = b and user_id = auth.uid()
  );
$$;

create or replace function public.bm_is_band_admin(b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.bm_memberships
    where band_id = b and user_id = auth.uid() and role = 'admin'
  );
$$;

-- Row Level Security ---------------------------------------------------
alter table public.bm_profiles enable row level security;
alter table public.bm_bands enable row level security;
alter table public.bm_memberships enable row level security;
alter table public.bm_invitations enable row level security;
alter table public.bm_events enable row level security;
alter table public.bm_attendance enable row level security;
alter table public.bm_transactions enable row level security;
alter table public.bm_tasks enable row level security;
alter table public.bm_songs enable row level security;
alter table public.bm_setlists enable row level security;
alter table public.bm_setlist_songs enable row level security;

-- Profiles
drop policy if exists "bm_profiles_self_read" on public.bm_profiles;
create policy "bm_profiles_self_read" on public.bm_profiles
  for select using (
    auth.uid() = id
    or exists (
      select 1 from public.bm_memberships m1
      join public.bm_memberships m2 on m1.band_id = m2.band_id
      where m1.user_id = auth.uid() and m2.user_id = bm_profiles.id
    )
  );
drop policy if exists "bm_profiles_self_insert" on public.bm_profiles;
create policy "bm_profiles_self_insert" on public.bm_profiles
  for insert with check (auth.uid() = id);
drop policy if exists "bm_profiles_self_update" on public.bm_profiles;
create policy "bm_profiles_self_update" on public.bm_profiles
  for update using (auth.uid() = id);

-- Bands
drop policy if exists "bm_bands_member_read" on public.bm_bands;
create policy "bm_bands_member_read" on public.bm_bands
  for select using (public.bm_is_band_member(id));
drop policy if exists "bm_bands_admin_update" on public.bm_bands;
create policy "bm_bands_admin_update" on public.bm_bands
  for update using (public.bm_is_band_admin(id));
drop policy if exists "bm_bands_self_insert" on public.bm_bands;
create policy "bm_bands_self_insert" on public.bm_bands
  for insert with check (auth.uid() is not null);

-- Memberships
drop policy if exists "bm_memberships_read" on public.bm_memberships;
create policy "bm_memberships_read" on public.bm_memberships
  for select using (public.bm_is_band_member(band_id));
drop policy if exists "bm_memberships_self_insert" on public.bm_memberships;
create policy "bm_memberships_self_insert" on public.bm_memberships
  for insert with check (auth.uid() = user_id);
drop policy if exists "bm_memberships_admin_delete" on public.bm_memberships;
create policy "bm_memberships_admin_delete" on public.bm_memberships
  for delete using (public.bm_is_band_admin(band_id));

-- Invitations
drop policy if exists "bm_invitations_admin_all" on public.bm_invitations;
create policy "bm_invitations_admin_all" on public.bm_invitations
  for all using (public.bm_is_band_admin(band_id))
  with check (public.bm_is_band_admin(band_id));

-- Events
drop policy if exists "bm_events_member_all" on public.bm_events;
create policy "bm_events_member_all" on public.bm_events
  for all using (public.bm_is_band_member(band_id))
  with check (public.bm_is_band_member(band_id));

-- Attendance
drop policy if exists "bm_attendance_member_read" on public.bm_attendance;
create policy "bm_attendance_member_read" on public.bm_attendance
  for select using (
    exists (
      select 1 from public.bm_events e
      where e.id = bm_attendance.event_id and public.bm_is_band_member(e.band_id)
    )
  );
drop policy if exists "bm_attendance_self_insert" on public.bm_attendance;
create policy "bm_attendance_self_insert" on public.bm_attendance
  for insert with check (auth.uid() = user_id);
drop policy if exists "bm_attendance_self_update" on public.bm_attendance;
create policy "bm_attendance_self_update" on public.bm_attendance
  for update using (auth.uid() = user_id);
drop policy if exists "bm_attendance_self_delete" on public.bm_attendance;
create policy "bm_attendance_self_delete" on public.bm_attendance
  for delete using (auth.uid() = user_id);

-- Transactions / Tasks / Songs / Setlists
drop policy if exists "bm_transactions_member_all" on public.bm_transactions;
create policy "bm_transactions_member_all" on public.bm_transactions
  for all using (public.bm_is_band_member(band_id))
  with check (public.bm_is_band_member(band_id));

drop policy if exists "bm_tasks_member_all" on public.bm_tasks;
create policy "bm_tasks_member_all" on public.bm_tasks
  for all using (public.bm_is_band_member(band_id))
  with check (public.bm_is_band_member(band_id));

drop policy if exists "bm_songs_member_all" on public.bm_songs;
create policy "bm_songs_member_all" on public.bm_songs
  for all using (public.bm_is_band_member(band_id))
  with check (public.bm_is_band_member(band_id));

drop policy if exists "bm_setlists_member_all" on public.bm_setlists;
create policy "bm_setlists_member_all" on public.bm_setlists
  for all using (public.bm_is_band_member(band_id))
  with check (public.bm_is_band_member(band_id));

drop policy if exists "bm_setlist_songs_member_all" on public.bm_setlist_songs;
create policy "bm_setlist_songs_member_all" on public.bm_setlist_songs
  for all using (
    exists (
      select 1 from public.bm_setlists s
      where s.id = bm_setlist_songs.setlist_id and public.bm_is_band_member(s.band_id)
    )
  )
  with check (
    exists (
      select 1 from public.bm_setlists s
      where s.id = bm_setlist_songs.setlist_id and public.bm_is_band_member(s.band_id)
    )
  );

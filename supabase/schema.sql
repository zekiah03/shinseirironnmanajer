-- Band Manager schema
-- Run this in the Supabase SQL editor when setting up a new project.

-- Extensions ------------------------------------------------------------
create extension if not exists "pgcrypto";

-- Profiles --------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  instrument text,
  created_at timestamptz not null default now()
);

-- Bands -----------------------------------------------------------------
create table if not exists public.bands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

-- Memberships -----------------------------------------------------------
create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('admin','member')),
  created_at timestamptz not null default now(),
  unique (band_id, user_id)
);

-- Invitations -----------------------------------------------------------
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  email text not null,
  token text unique not null default encode(gen_random_bytes(24),'hex'),
  role text not null default 'member',
  invited_by uuid references public.profiles(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Events / schedule -----------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  title text not null,
  kind text not null default 'rehearsal'
    check (kind in ('rehearsal','live','recording','meeting','other')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  notes text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('yes','no','maybe','pending')),
  note text,
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- Money -----------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  occurred_on date not null default current_date,
  kind text not null check (kind in ('income','expense')),
  category text,
  description text,
  amount numeric(12,2) not null check (amount >= 0),
  paid_by uuid references public.profiles(id),
  split_among uuid[] not null default '{}',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Tasks -----------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  title text not null,
  description text,
  assignee_id uuid references public.profiles(id),
  due_date date,
  status text not null default 'todo' check (status in ('todo','doing','done')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Songs / setlists ------------------------------------------------------
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  title text not null,
  artist text,
  duration_seconds int,
  song_key text,
  bpm int,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.setlists (
  id uuid primary key default gen_random_uuid(),
  band_id uuid not null references public.bands(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  name text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.setlist_songs (
  id uuid primary key default gen_random_uuid(),
  setlist_id uuid not null references public.setlists(id) on delete cascade,
  song_id uuid not null references public.songs(id) on delete cascade,
  position int not null,
  unique (setlist_id, position)
);

-- Helper: is current user a member of band? -----------------------------
create or replace function public.is_band_member(b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where band_id = b and user_id = auth.uid()
  );
$$;

create or replace function public.is_band_admin(b uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships
    where band_id = b and user_id = auth.uid() and role = 'admin'
  );
$$;

-- Row Level Security ---------------------------------------------------
alter table public.profiles enable row level security;
alter table public.bands enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.events enable row level security;
alter table public.attendance enable row level security;
alter table public.transactions enable row level security;
alter table public.tasks enable row level security;
alter table public.songs enable row level security;
alter table public.setlists enable row level security;
alter table public.setlist_songs enable row level security;

-- profiles: anyone authenticated can read profiles of band-mates; user can update own
drop policy if exists "profiles_self_read" on public.profiles;
create policy "profiles_self_read" on public.profiles
  for select using (
    auth.uid() = id
    or exists (
      select 1 from public.memberships m1
      join public.memberships m2 on m1.band_id = m2.band_id
      where m1.user_id = auth.uid() and m2.user_id = profiles.id
    )
  );
drop policy if exists "profiles_self_upsert" on public.profiles;
create policy "profiles_self_upsert" on public.profiles
  for insert with check (auth.uid() = id);
drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_update" on public.profiles
  for update using (auth.uid() = id);

-- bands: members can read; admins can update
drop policy if exists "bands_member_read" on public.bands;
create policy "bands_member_read" on public.bands
  for select using (public.is_band_member(id));
drop policy if exists "bands_admin_update" on public.bands;
create policy "bands_admin_update" on public.bands
  for update using (public.is_band_admin(id));

-- memberships: members can read membership rows for bands they belong to
drop policy if exists "memberships_read" on public.memberships;
create policy "memberships_read" on public.memberships
  for select using (public.is_band_member(band_id));
drop policy if exists "memberships_self_insert" on public.memberships;
create policy "memberships_self_insert" on public.memberships
  for insert with check (auth.uid() = user_id);
drop policy if exists "memberships_admin_delete" on public.memberships;
create policy "memberships_admin_delete" on public.memberships
  for delete using (public.is_band_admin(band_id));

-- invitations: admins manage; everyone can look up their own by token via RPC (handled in code)
drop policy if exists "invitations_admin_all" on public.invitations;
create policy "invitations_admin_all" on public.invitations
  for all using (public.is_band_admin(band_id))
  with check (public.is_band_admin(band_id));

-- generic helper to make a "members can do everything within their band" policy
-- events
drop policy if exists "events_member_all" on public.events;
create policy "events_member_all" on public.events
  for all using (public.is_band_member(band_id))
  with check (public.is_band_member(band_id));

-- attendance: any band member can read and write their own row
drop policy if exists "attendance_member_read" on public.attendance;
create policy "attendance_member_read" on public.attendance
  for select using (
    exists (
      select 1 from public.events e
      where e.id = attendance.event_id and public.is_band_member(e.band_id)
    )
  );
drop policy if exists "attendance_self_write" on public.attendance;
create policy "attendance_self_write" on public.attendance
  for insert with check (auth.uid() = user_id);
drop policy if exists "attendance_self_update" on public.attendance;
create policy "attendance_self_update" on public.attendance
  for update using (auth.uid() = user_id);
drop policy if exists "attendance_self_delete" on public.attendance;
create policy "attendance_self_delete" on public.attendance
  for delete using (auth.uid() = user_id);

-- transactions / tasks / songs / setlists: any band member can read & write
drop policy if exists "transactions_member_all" on public.transactions;
create policy "transactions_member_all" on public.transactions
  for all using (public.is_band_member(band_id))
  with check (public.is_band_member(band_id));

drop policy if exists "tasks_member_all" on public.tasks;
create policy "tasks_member_all" on public.tasks
  for all using (public.is_band_member(band_id))
  with check (public.is_band_member(band_id));

drop policy if exists "songs_member_all" on public.songs;
create policy "songs_member_all" on public.songs
  for all using (public.is_band_member(band_id))
  with check (public.is_band_member(band_id));

drop policy if exists "setlists_member_all" on public.setlists;
create policy "setlists_member_all" on public.setlists
  for all using (public.is_band_member(band_id))
  with check (public.is_band_member(band_id));

drop policy if exists "setlist_songs_member_all" on public.setlist_songs;
create policy "setlist_songs_member_all" on public.setlist_songs
  for all using (
    exists (
      select 1 from public.setlists s
      where s.id = setlist_songs.setlist_id and public.is_band_member(s.band_id)
    )
  )
  with check (
    exists (
      select 1 from public.setlists s
      where s.id = setlist_songs.setlist_id and public.is_band_member(s.band_id)
    )
  );

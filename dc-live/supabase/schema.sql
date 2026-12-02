-- DC LIVE – DesiCrew Online Radio (dclive.in)
-- Supabase PostgreSQL Schema & Row Level Security Policies

create extension if not exists "pgcrypto";

-- 1. USERS
create table if not exists public.users (
  uid uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role text not null default 'listener' check (role in ('admin', 'broadcaster', 'listener')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. BROADCASTERS
create table if not exists public.broadcasters (
  id uuid primary key default gen_random_uuid(),
  uid uuid references public.users(uid) on delete set null,
  name text not null,
  email text not null unique,
  bio text default '',
  approved boolean not null default true,
  active boolean not null default true,
  total_broadcasts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. BROADCASTS
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  room_name text not null default 'dclive-main-studio',
  programme_id uuid,
  programme_name text not null,
  category text default 'Live Talk',
  host_uid uuid not null references public.users(uid) on delete cascade,
  host_name text not null,
  status text not null check (status in ('live', 'paused', 'ended')),
  start_time timestamptz not null default now(),
  end_time timestamptz,
  duration_seconds integer not null default 0,
  peak_listeners integer not null default 0,
  average_listeners numeric(10, 2) not null default 0,
  listener_samples_sum integer not null default 0,
  listener_samples_count integer not null default 1,
  consent_confirmed boolean not null default false,
  recording_consented boolean not null default false,
  source_type text not null default 'google-meet-tab',
  meet_url text
);

create index if not exists idx_broadcasts_status_start on public.broadcasts (status, start_time desc);

-- 4. PROGRAMMES
create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  broadcaster_id uuid,
  broadcaster_name text not null,
  start_time timestamptz not null,
  duration_minutes integer not null default 60,
  category text not null default 'Community',
  image_url text,
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. ANNOUNCEMENTS
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  priority text not null default 'info' check (priority in ('info', 'important', 'urgent')),
  active boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_announcements_active_created on public.announcements (active, created_at desc);

-- 6. STATION SETTINGS
create table if not exists public.station_settings (
  id text primary key default 'default',
  station_name text not null default 'DC LIVE',
  tagline text not null default 'We Care... We Share... & We Are on Air!',
  website text not null default 'https://dclive.in',
  active_broadcast_id uuid,
  chat_enabled boolean not null default true,
  geo_analytics_enabled boolean not null default false,
  maintenance_mode boolean not null default false,
  target_bitrate_kbps integer not null default 128,
  updated_at timestamptz not null default now()
);

insert into public.station_settings (id)
values ('default')
on conflict (id) do nothing;

-- 7. LISTENERS (Attendance & Duration Log)
create table if not exists public.listeners (
  id text primary key,
  broadcast_id uuid references public.broadcasts(id) on delete set null,
  display_name text default 'Listener',
  connected_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  disconnected_at timestamptz,
  duration_seconds integer not null default 0,
  country text,
  city text,
  geo_consent boolean not null default false,
  active boolean not null default true
);

-- 9. BROADCAST TRANSCRIPTS
create table if not exists public.broadcast_transcripts (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete cascade,
  speaker text not null default 'Host / Meet',
  text text not null,
  created_at timestamptz not null default now()
);

-- 8. BROADCAST ANALYTICS
create table if not exists public.broadcast_analytics (
  id uuid primary key,
  broadcast_id uuid not null references public.broadcasts(id) on delete cascade,
  programme_name text not null,
  host_name text not null,
  date timestamptz not null default now(),
  duration_seconds integer not null default 0,
  total_unique_listeners integer not null default 0,
  peak_listeners integer not null default 0,
  average_listeners numeric(10, 2) not null default 0,
  total_listening_hours numeric(10, 2) not null default 0,
  geo_breakdown jsonb not null default '{}'::jsonb
);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================
alter table public.users enable row level security;
alter table public.broadcasters enable row level security;
alter table public.broadcasts enable row level security;
alter table public.programmes enable row level security;
alter table public.announcements enable row level security;
alter table public.station_settings enable row level security;
alter table public.listeners enable row level security;
alter table public.broadcast_analytics enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users
    where uid = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_broadcaster()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users
    where uid = auth.uid() and role in ('broadcaster', 'admin')
  );
$$;

-- Users
create policy "Users read own or admin reads all"
  on public.users for select
  using (auth.uid() = uid or public.is_admin());

create policy "Users insert own listener profile"
  on public.users for insert
  with check (auth.uid() = uid and role = 'listener');

create policy "Admins update users"
  on public.users for update
  using (public.is_admin());

-- Broadcasters
create policy "Broadcasters read by staff"
  on public.broadcasters for select
  using (public.is_broadcaster());

create policy "Admins manage broadcasters"
  on public.broadcasters for all
  using (public.is_admin());

-- Broadcasts (public read, broadcaster/admin write)
create policy "Public read broadcasts"
  on public.broadcasts for select
  using (true);

create policy "Broadcasters create broadcasts"
  on public.broadcasts for insert
  with check (public.is_broadcaster() and host_uid = auth.uid() and consent_confirmed = true);

create policy "Host or admin updates broadcast"
  on public.broadcasts for update
  using (public.is_admin() or (public.is_broadcaster() and host_uid = auth.uid()));

-- Programmes (public read, staff write)
create policy "Public read programmes"
  on public.programmes for select
  using (true);

create policy "Staff manage programmes"
  on public.programmes for all
  using (public.is_broadcaster());

-- Announcements (public read, admin write)
create policy "Public read announcements"
  on public.announcements for select
  using (true);

create policy "Admins manage announcements"
  on public.announcements for all
  using (public.is_admin());

-- Station settings (public read, admin write)
create policy "Public read station settings"
  on public.station_settings for select
  using (true);

create policy "Admins update station settings"
  on public.station_settings for all
  using (public.is_admin());

-- Listeners & Analytics (admin read; backend service_role writes)
create policy "Admins read listeners"
  on public.listeners for select
  using (public.is_admin());

create policy "Admins read analytics"
  on public.broadcast_analytics for select
  using (public.is_admin());

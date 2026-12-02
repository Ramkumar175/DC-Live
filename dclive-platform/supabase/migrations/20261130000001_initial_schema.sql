-- DCLive Multi-Platform Live Broadcasting System
-- Supabase PostgreSQL Schema (13 Core Tables)

create extension if not exists "pgcrypto";

-- 1. ROLES
create table if not exists public.roles (
  key text primary key,
  label text not null,
  description text default ''
);

insert into public.roles (key, label, description) values
  ('super_admin', 'Super Admin', 'Full platform ownership and system configuration'),
  ('admin', 'Admin', 'User, host, analytics, and broadcast management'),
  ('radio_manager', 'Radio Manager', 'Programme schedules, hosts, and stream moderation'),
  ('broadcaster', 'Broadcaster', 'Live audio/video studio broadcasting'),
  ('host', 'Host', 'Live show hosting and Google Meet relay'),
  ('listener', 'Listener', 'Public radio/video listening and live chat')
on conflict (key) do nothing;

-- 2. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role text not null default 'listener' references public.roles(key),
  avatar_url text,
  push_token text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. HOSTS
create table if not exists public.hosts (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  name text not null,
  email text not null unique,
  bio text default '',
  approved boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. STREAM SOURCES
create table if not exists public.stream_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  source_type text not null check (source_type in ('webrtc', 'rtmp', 'hls', 'google_meet')),
  ingest_url text,
  playback_hls_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. BROADCASTS
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  host_name text not null,
  mode text not null check (mode in ('audio', 'video', 'audio_video', 'google_meet')),
  status text not null default 'live' check (status in ('live', 'paused', 'ended')),
  stream_source_id uuid references public.stream_sources(id) on delete set null,
  hls_url text,
  webrtc_room text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  peak_listeners integer not null default 0,
  recording_enabled boolean not null default false,
  consent_confirmed boolean not null default false
);

create index if not exists idx_broadcasts_status on public.broadcasts (status, started_at desc);

-- 6. BROADCAST SESSIONS
create table if not exists public.broadcast_sessions (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid not null references public.broadcasts(id) on delete cascade,
  bitrate_kbps integer default 0,
  latency_ms integer default 0,
  connection_quality text default 'good',
  recorded_at timestamptz not null default now()
);

-- 7. LISTENERS
create table if not exists public.listeners (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete set null,
  profile_id uuid references public.profiles(id) on delete set null,
  display_name text not null default 'Listener',
  platform text not null default 'web' check (platform in ('web', 'android', 'ios')),
  joined_at timestamptz not null default now(),
  last_heartbeat_at timestamptz not null default now(),
  left_at timestamptz,
  duration_seconds integer not null default 0,
  is_active boolean not null default true
);

-- 8. CHAT MESSAGES
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  message text not null,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

-- 9. BROADCAST RECORDINGS
create table if not exists public.broadcast_recordings (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid not null references public.broadcasts(id) on delete cascade,
  storage_path text not null,
  duration_seconds integer not null default 0,
  consented boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. SCHEDULES
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  host_name text not null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 60,
  category text not null default 'Live Show',
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed')),
  created_at timestamptz not null default now()
);

-- 11. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  channel text not null default 'broadcast',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 12. ANALYTICS
create table if not exists public.analytics (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete cascade,
  total_listeners integer not null default 0,
  peak_listeners integer not null default 0,
  streaming_hours numeric(10, 2) not null default 0,
  recorded_date date not null default current_date
);

-- 13. SUBSCRIPTIONS
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  plan_name text not null default 'free' check (plan_name in ('free', 'broadcaster_pro', 'station_enterprise')),
  status text not null default 'active' check (status in ('active', 'cancelled', 'expired')),
  valid_until timestamptz,
  created_at timestamptz not null default now()
);

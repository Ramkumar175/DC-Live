-- DCLive – Online Radio & Live Audio/Video Broadcasting
-- Initial Supabase PostgreSQL Migration (15 Core Tables)

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  avatar_url text,
  role text not null default 'registered_user' check (
    role in (
      'super_admin',
      'admin',
      'station_manager',
      'broadcaster',
      'presenter',
      'moderator',
      'registered_user',
      'guest_listener'
    )
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. STATIONS
create table if not exists public.stations (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'DCLive',
  tagline text not null default 'We Care ... We Share .. & We are on Air..',
  logo_url text,
  website_url text default 'https://dclive.in',
  is_on_air boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. CHANNELS
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.stations(id) on delete cascade,
  name text not null,
  slug text not null unique,
  channel_type text not null check (channel_type in ('radio', 'tv', 'meeting')),
  stream_path text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. PROGRAMMES
create table if not exists public.programmes (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references public.channels(id) on delete set null,
  title text not null,
  description text default '',
  presenter_id uuid references public.profiles(id) on delete set null,
  presenter_name text not null,
  category text not null default 'Live Talk',
  cover_image_url text,
  scheduled_start timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. BROADCASTS
create table if not exists public.broadcasts (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid references public.channels(id) on delete set null,
  programme_id uuid references public.programmes(id) on delete set null,
  presenter_id uuid not null references public.profiles(id) on delete cascade,
  presenter_name text not null,
  title text not null,
  mode text not null check (mode in ('audio_only', 'video_only', 'audio_video', 'meeting_relay')),
  status text not null default 'starting' check (status in ('starting', 'live', 'paused', 'ended', 'failed')),
  stream_path text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0,
  peak_listeners integer not null default 0,
  peak_viewers integer not null default 0,
  consent_confirmed boolean not null default false
);

create index if not exists idx_broadcasts_status_started on public.broadcasts (status, started_at desc);

-- 6. STREAM SESSIONS (MediaMTX Publishing Sessions & Credentials Audit)
create table if not exists public.stream_sessions (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  stream_path text not null,
  protocol text not null check (protocol in ('webrtc', 'rtmp', 'hls')),
  token_hash text not null,
  expires_at timestamptz not null,
  confirmed_by_server boolean not null default false,
  bitrate_kbps integer default 0,
  latency_ms integer default 0,
  created_at timestamptz not null default now()
);

-- 7. LISTENERS
create table if not exists public.listeners (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  display_name text not null default 'Guest Listener',
  platform text not null default 'web' check (platform in ('web', 'android', 'ios')),
  mode text not null default 'radio' check (mode in ('radio', 'tv')),
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  left_at timestamptz,
  duration_seconds integer not null default 0,
  is_active boolean not null default true
);

create index if not exists idx_listeners_active on public.listeners (is_active, broadcast_id);

-- 8. MEETING ROOMS
create table if not exists public.meeting_rooms (
  id uuid primary key default gen_random_uuid(),
  room_name text not null unique,
  title text not null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  external_meet_url text,
  is_broadcasting boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 9. MEETING PARTICIPANTS
create table if not exists public.meeting_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.meeting_rooms(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  display_name text not null,
  role text not null default 'participant' check (role in ('host', 'co_host', 'participant')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  speaking_seconds integer not null default 0
);

-- 10. CHAT MESSAGES
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  broadcast_id uuid references public.broadcasts(id) on delete cascade,
  channel_slug text not null default 'tv-main',
  user_id uuid references public.profiles(id) on delete set null,
  sender_name text not null,
  message text not null,
  reaction text,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_created on public.chat_messages (channel_slug, created_at desc);

-- 11. PLAYLISTS
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 12. MEDIA FILES
create table if not exists public.media_files (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid references public.playlists(id) on delete set null,
  title text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 13. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  notification_type text not null default 'broadcast_started',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 14. ANNOUNCEMENTS
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  priority text not null default 'info' check (priority in ('info', 'important', 'urgent')),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 15. AUDIT LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

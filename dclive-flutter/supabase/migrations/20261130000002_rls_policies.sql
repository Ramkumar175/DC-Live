-- DCLive Row Level Security (RLS) Policies

alter table public.profiles enable row level security;
alter table public.stations enable row level security;
alter table public.channels enable row level security;
alter table public.programmes enable row level security;
alter table public.broadcasts enable row level security;
alter table public.stream_sessions enable row level security;
alter table public.listeners enable row level security;
alter table public.meeting_rooms enable row level security;
alter table public.meeting_participants enable row level security;
alter table public.chat_messages enable row level security;
alter table public.playlists enable row level security;
alter table public.media_files enable row level security;
alter table public.notifications enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_logs enable row level security;

create or replace function public.current_user_role()
returns text
language sql
security definer
stable
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin_level()
returns boolean
language sql
security definer
stable
as $$
  select coalesce(public.current_user_role() in ('super_admin', 'admin', 'station_manager'), false);
$$;

create or replace function public.can_broadcast()
returns boolean
language sql
security definer
stable
as $$
  select coalesce(
    public.current_user_role() in ('super_admin', 'admin', 'station_manager', 'broadcaster', 'presenter'),
    false
  );
$$;

-- Profiles
create policy "Profiles read own or admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin_level());
create policy "Profiles insert self" on public.profiles
  for insert with check (auth.uid() = id and role = 'registered_user');
create policy "Admins update profiles" on public.profiles
  for update using (public.is_admin_level() or auth.uid() = id);

-- Stations & Channels (public read, admin write)
create policy "Public read stations" on public.stations for select using (true);
create policy "Admins manage stations" on public.stations for all using (public.is_admin_level());

create policy "Public read channels" on public.channels for select using (true);
create policy "Admins manage channels" on public.channels for all using (public.is_admin_level());

-- Programmes (public read, broadcasters/admins write)
create policy "Public read programmes" on public.programmes for select using (true);
create policy "Staff manage programmes" on public.programmes for all using (public.can_broadcast());

-- Broadcasts (public read, broadcasters insert/update own, admins all)
create policy "Public read broadcasts" on public.broadcasts for select using (true);
create policy "Broadcasters create broadcasts" on public.broadcasts
  for insert with check (public.can_broadcast() and presenter_id = auth.uid() and consent_confirmed = true);
create policy "Broadcasters update own broadcasts" on public.broadcasts
  for update using (public.is_admin_level() or (public.can_broadcast() and presenter_id = auth.uid()));

-- Stream Sessions (owner or admin read; Edge Function service_role writes)
create policy "Stream sessions read own or admin" on public.stream_sessions
  for select using (auth.uid() = user_id or public.is_admin_level());

-- Listeners (public insert/update own heartbeat, admins read all)
create policy "Public insert listener session" on public.listeners for insert with check (true);
create policy "Public update listener session" on public.listeners for update using (true);
create policy "Admins read listeners" on public.listeners for select using (public.is_admin_level());

-- Meeting Rooms & Participants
create policy "Authenticated read meeting rooms" on public.meeting_rooms for select using (auth.role() = 'authenticated');
create policy "Broadcasters manage meeting rooms" on public.meeting_rooms for all using (public.can_broadcast());

create policy "Authenticated read participants" on public.meeting_participants for select using (auth.role() = 'authenticated');
create policy "Authenticated join participants" on public.meeting_participants for insert with check (auth.role() = 'authenticated');

-- Chat Messages (public read non-deleted, authenticated insert, moderator/admin delete)
create policy "Public read chat" on public.chat_messages for select using (is_deleted = false or public.is_admin_level());
create policy "Authenticated send chat" on public.chat_messages for insert with check (auth.role() = 'authenticated');
create policy "Moderators delete chat" on public.chat_messages
  for update using (public.current_user_role() in ('super_admin', 'admin', 'station_manager', 'moderator'));

-- Playlists & Media Files
create policy "Staff read media" on public.playlists for select using (public.can_broadcast());
create policy "Admins manage playlists" on public.playlists for all using (public.is_admin_level());
create policy "Staff read media files" on public.media_files for select using (public.can_broadcast());
create policy "Admins manage media files" on public.media_files for all using (public.is_admin_level());

-- Notifications & Announcements
create policy "Users read own notifications" on public.notifications
  for select using (auth.uid() = user_id or user_id is null);
create policy "Public read announcements" on public.announcements for select using (true);
create policy "Admins manage announcements" on public.announcements for all using (public.is_admin_level());

-- Audit Logs
create policy "Admins read audit logs" on public.audit_logs for select using (public.is_admin_level());

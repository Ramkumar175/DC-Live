-- DCLive Row Level Security (RLS) Policies

alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.hosts enable row level security;
alter table public.stream_sources enable row level security;
alter table public.broadcasts enable row level security;
alter table public.broadcast_sessions enable row level security;
alter table public.listeners enable row level security;
alter table public.chat_messages enable row level security;
alter table public.broadcast_recordings enable row level security;
alter table public.schedules enable row level security;
alter table public.notifications enable row level security;
alter table public.analytics enable row level security;
alter table public.subscriptions enable row level security;

create or replace function public.user_role()
returns text language sql security definer stable as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select coalesce(public.user_role() in ('super_admin', 'admin', 'radio_manager'), false);
$$;

create or replace function public.can_broadcast()
returns boolean language sql security definer stable as $$
  select coalesce(public.user_role() in ('super_admin', 'admin', 'radio_manager', 'broadcaster', 'host'), false);
$$;

create policy "Public read roles" on public.roles for select using (true);
create policy "Profiles read own or admin" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "Profiles insert self" on public.profiles for insert with check (auth.uid() = id and role = 'listener');
create policy "Admins manage profiles" on public.profiles for update using (public.is_admin() or auth.uid() = id);

create policy "Public read hosts" on public.hosts for select using (true);
create policy "Admins manage hosts" on public.hosts for all using (public.is_admin());

create policy "Public read stream sources" on public.stream_sources for select using (true);
create policy "Admins manage stream sources" on public.stream_sources for all using (public.is_admin());

create policy "Public read broadcasts" on public.broadcasts for select using (true);
create policy "Broadcasters create broadcasts" on public.broadcasts for insert with check (public.can_broadcast() and host_id = auth.uid() and consent_confirmed = true);
create policy "Host or admin update broadcasts" on public.broadcasts for update using (public.is_admin() or host_id = auth.uid());

create policy "Staff read sessions" on public.broadcast_sessions for select using (public.can_broadcast());
create policy "Public insert listeners" on public.listeners for insert with check (true);
create policy "Public update listeners" on public.listeners for update using (true);
create policy "Admins read listeners" on public.listeners for select using (public.is_admin());

create policy "Public read chat" on public.chat_messages for select using (is_deleted = false);
create policy "Authenticated send chat" on public.chat_messages for insert with check (auth.role() = 'authenticated');
create policy "Admins moderate chat" on public.chat_messages for update using (public.is_admin());

create policy "Public read consented recordings" on public.broadcast_recordings for select using (consented = true);
create policy "Public read schedules" on public.schedules for select using (true);
create policy "Staff manage schedules" on public.schedules for all using (public.can_broadcast());

create policy "Users read own notifications" on public.notifications for select using (auth.uid() = profile_id or profile_id is null);
create policy "Admins read analytics" on public.analytics for select using (public.is_admin());
create policy "Users read own subscription" on public.subscriptions for select using (auth.uid() = profile_id or public.is_admin());

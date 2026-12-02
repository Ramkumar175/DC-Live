-- DCLive Seed Data
insert into public.stations (id, name, tagline, website_url, is_on_air)
values (
  '00000000-0000-0000-0000-000000000001',
  'DCLive',
  'We Care ... We Share .. & We are on Air..',
  'https://dclive.in',
  false
)
on conflict (id) do nothing;

insert into public.channels (station_id, name, slug, channel_type, stream_path)
values
  ('00000000-0000-0000-0000-000000000001', 'DCLive Main Radio', 'radio-main', 'radio', '/radio/main'),
  ('00000000-0000-0000-0000-000000000001', 'DCLive Secondary Radio', 'radio-secondary', 'radio', '/radio/secondary'),
  ('00000000-0000-0000-0000-000000000001', 'DCLive Live TV', 'tv-main', 'tv', '/tv/main'),
  ('00000000-0000-0000-0000-000000000001', 'DCLive Meeting Relay', 'meeting-live', 'meeting', '/meeting/live')
on conflict (slug) do nothing;

import { isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';
import {
  AnnouncementRecord,
  BroadcastAnalyticsRecord,
  BroadcastRecord,
  BroadcasterRecord,
  ListenerSession,
  ProgrammeRecord,
  StationSettings,
} from '../types';

export const DEFAULT_STATION_SETTINGS: StationSettings = {
  id: 'default',
  stationName: 'DC LIVE',
  tagline: 'We Care... We Share... & We Are on Air!',
  website: 'https://dclive.in',
  activeBroadcastId: null,
  livekitRoomName: 'dclive-main-studio',
  chatEnabled: true,
  geoAnalyticsEnabled: false,
  maintenanceMode: false,
  targetBitrateKbps: 128,
  updatedAt: new Date().toISOString(),
};

function mapBroadcast(row: Record<string, any>): BroadcastRecord {
  return {
    id: row.id,
    roomName: row.room_name || 'dclive-main-studio',
    programmeId: row.programme_id || undefined,
    programmeName: row.programme_name,
    category: row.category || undefined,
    hostUid: row.host_uid,
    hostName: row.host_name,
    status: row.status,
    startTime: row.start_time,
    endTime: row.end_time || undefined,
    durationSeconds: row.duration_seconds ?? 0,
    peakListeners: row.peak_listeners ?? 0,
    averageListeners: Number(row.average_listeners ?? 0),
    listenerSamplesSum: row.listener_samples_sum ?? 0,
    listenerSamplesCount: row.listener_samples_count ?? 1,
    consentConfirmed: Boolean(row.consent_confirmed),
    recordingConsented: Boolean(row.recording_consented),
    sourceType: 'google-meet-tab',
  };
}

function mapProgramme(row: Record<string, any>): ProgrammeRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    broadcasterId: row.broadcaster_id || undefined,
    broadcasterName: row.broadcaster_name,
    startTime: row.start_time,
    durationMinutes: row.duration_minutes ?? 60,
    category: row.category || 'Community',
    imageUrl: row.image_url || undefined,
    status: row.status || 'upcoming',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAnnouncement(row: Record<string, any>): AnnouncementRecord {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    priority: row.priority || 'info',
    active: Boolean(row.active),
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function mapBroadcaster(row: Record<string, any>): BroadcasterRecord {
  return {
    id: row.id,
    uid: row.uid || '',
    name: row.name,
    email: row.email,
    bio: row.bio || '',
    approved: Boolean(row.approved),
    active: Boolean(row.active),
    totalBroadcasts: row.total_broadcasts ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getStationSettings(): Promise<StationSettings> {
  if (!isSupabaseConfigured()) {
    return DEFAULT_STATION_SETTINGS;
  }
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('station_settings')
    .select('*')
    .eq('id', 'default')
    .maybeSingle();

  if (!data) {
    return DEFAULT_STATION_SETTINGS;
  }

  return {
    id: 'default',
    stationName: data.station_name,
    tagline: data.tagline,
    website: data.website,
    activeBroadcastId: data.active_broadcast_id || null,
    livekitRoomName: 'dclive-main-studio',
    chatEnabled: Boolean(data.chat_enabled),
    geoAnalyticsEnabled: Boolean(data.geo_analytics_enabled),
    maintenanceMode: Boolean(data.maintenance_mode),
    targetBitrateKbps: data.target_bitrate_kbps ?? 128,
    updatedAt: data.updated_at,
  };
}

export async function updateStationSettings(
  updates: Partial<StationSettings>
): Promise<StationSettings> {
  const supabase = getSupabaseAdmin();
  const current = await getStationSettings();
  const merged: StationSettings = {
    ...current,
    ...updates,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };

  await supabase.from('station_settings').upsert({
    id: 'default',
    station_name: merged.stationName,
    tagline: merged.tagline,
    website: merged.website,
    active_broadcast_id: merged.activeBroadcastId,
    chat_enabled: merged.chatEnabled,
    geo_analytics_enabled: merged.geoAnalyticsEnabled,
    maintenance_mode: merged.maintenanceMode,
    target_bitrate_kbps: merged.targetBitrateKbps,
    updated_at: merged.updatedAt,
  });

  return merged;
}

export async function getActiveBroadcast(): Promise<BroadcastRecord | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('broadcasts')
    .select('*')
    .in('status', ['live', 'paused'])
    .order('start_time', { ascending: false })
    .limit(1)
    .maybeSingle();

  return data ? mapBroadcast(data) : null;
}

export async function getBroadcastById(id: string): Promise<BroadcastRecord | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from('broadcasts').select('*').eq('id', id).maybeSingle();
  return data ? mapBroadcast(data) : null;
}

export async function listBroadcasts(limit = 50): Promise<BroadcastRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('broadcasts')
    .select('*')
    .order('start_time', { ascending: false })
    .limit(limit);
  return (data || []).map(mapBroadcast);
}

export async function saveBroadcast(record: BroadcastRecord): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('broadcasts').upsert({
    id: record.id,
    room_name: record.roomName,
    programme_id: record.programmeId || null,
    programme_name: record.programmeName,
    category: record.category || 'Live Talk',
    host_uid: record.hostUid,
    host_name: record.hostName,
    status: record.status,
    start_time: record.startTime,
    end_time: record.endTime || null,
    duration_seconds: record.durationSeconds,
    peak_listeners: record.peakListeners,
    average_listeners: record.averageListeners,
    listener_samples_sum: record.listenerSamplesSum,
    listener_samples_count: record.listenerSamplesCount,
    consent_confirmed: record.consentConfirmed,
    recording_consented: record.recordingConsented,
    source_type: record.sourceType,
  });
}

export async function listProgrammes(): Promise<ProgrammeRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('programmes')
    .select('*')
    .order('start_time', { ascending: true });
  return (data || []).map(mapProgramme);
}

export async function saveProgramme(record: ProgrammeRecord): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('programmes').upsert({
    id: record.id,
    title: record.title,
    description: record.description,
    broadcaster_id: record.broadcasterId || null,
    broadcaster_name: record.broadcasterName,
    start_time: record.startTime,
    duration_minutes: record.durationMinutes,
    category: record.category,
    image_url: record.imageUrl || null,
    status: record.status,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  });
}

export async function deleteProgramme(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('programmes').delete().eq('id', id);
}

export async function listAnnouncements(onlyActive = false): Promise<AnnouncementRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(30);
  if (onlyActive) {
    query = query.eq('active', true);
  }
  const { data } = await query;
  return (data || []).map(mapAnnouncement);
}

export async function saveAnnouncement(record: AnnouncementRecord): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('announcements').upsert({
    id: record.id,
    title: record.title,
    message: record.message,
    priority: record.priority,
    active: record.active,
    created_by: record.createdBy,
    created_at: record.createdAt,
  });
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('announcements').delete().eq('id', id);
}

export async function listBroadcasters(): Promise<BroadcasterRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('broadcasters')
    .select('*')
    .order('created_at', { ascending: false });
  return (data || []).map(mapBroadcaster);
}

export async function saveBroadcaster(record: BroadcasterRecord): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('broadcasters').upsert({
    id: record.id,
    uid: record.uid || null,
    name: record.name,
    email: record.email,
    bio: record.bio || '',
    approved: record.approved,
    active: record.active,
    total_broadcasts: record.totalBroadcasts,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  });
}

export async function deleteBroadcaster(id: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('broadcasters').delete().eq('id', id);
}

export async function upsertListenerSession(session: ListenerSession): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabaseAdmin();
  await supabase.from('listeners').upsert({
    id: session.id,
    broadcast_id: session.broadcastId,
    connected_at: session.connectedAt,
    last_heartbeat_at: session.lastHeartbeatAt,
    disconnected_at: session.disconnectedAt || null,
    country: session.country || null,
    city: session.city || null,
    geo_consent: session.geoConsent,
    active: session.active,
  });
}

export async function saveBroadcastAnalytics(record: BroadcastAnalyticsRecord): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('broadcast_analytics').upsert({
    id: record.id,
    broadcast_id: record.broadcastId,
    programme_name: record.programmeName,
    host_name: record.hostName,
    date: record.date,
    duration_seconds: record.durationSeconds,
    total_unique_listeners: record.totalUniqueListeners,
    peak_listeners: record.peakListeners,
    average_listeners: record.averageListeners,
    total_listening_hours: record.totalListeningHours,
    geo_breakdown: record.geoBreakdown,
  });
}

export async function listBroadcastAnalytics(limit = 30): Promise<BroadcastAnalyticsRecord[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('broadcast_analytics')
    .select('*')
    .order('date', { ascending: false })
    .limit(limit);

  return (data || []).map((row) => ({
    id: row.id,
    broadcastId: row.broadcast_id,
    programmeName: row.programme_name,
    hostName: row.host_name,
    date: row.date,
    durationSeconds: row.duration_seconds,
    totalUniqueListeners: row.total_unique_listeners,
    peakListeners: row.peak_listeners,
    averageListeners: Number(row.average_listeners),
    totalListeningHours: Number(row.total_listening_hours),
    geoBreakdown: row.geo_breakdown || {},
  }));
}

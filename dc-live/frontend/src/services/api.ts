import { supabase } from '../config/supabase';
import {
  AnnouncementRecord,
  BroadcastRecord,
  BroadcasterRecord,
  InfraHealth,
  ProgrammeRecord,
  SpeakerActivity,
  StationSettings,
  StreamHealth,
  UserProfile,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  health: () => request<InfraHealth>('/api/health'),
  getMe: () => request<{ user: UserProfile }>('/api/auth/me'),
  demoLogin: () =>
    request<{ email: string; password: string }>('/api/auth/demo-login', {
      method: 'POST',
    }),

  getActiveBroadcast: () =>
    request<{
      broadcast: BroadcastRecord | null;
      liveListenerCount: number;
      streamHealth: StreamHealth | null;
    }>('/api/broadcasts/active'),

  listBroadcasts: (limit = 50) =>
    request<{ broadcasts: BroadcastRecord[] }>(`/api/broadcasts?limit=${limit}`),

  startBroadcast: (payload: {
    programmeId?: string;
    programmeName: string;
    category?: string;
    consentConfirmed: boolean;
    recordingConsented?: boolean;
    meetUrl?: string;
  }) =>
    request<{ broadcast: BroadcastRecord }>('/api/broadcasts/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  pauseBroadcast: (id: string) =>
    request<{ broadcast: BroadcastRecord }>(`/api/broadcasts/${id}/pause`, { method: 'POST' }),

  resumeBroadcast: (id: string) =>
    request<{ broadcast: BroadcastRecord }>(`/api/broadcasts/${id}/resume`, { method: 'POST' }),

  stopBroadcast: (
    id: string,
    stats?: { hostSpeakingSeconds?: number; guestSpeakingSeconds?: number }
  ) =>
    request<{ broadcast: BroadcastRecord }>(`/api/broadcasts/${id}/stop`, {
      method: 'POST',
      body: JSON.stringify(stats || {}),
    }),

  forceEndActiveBroadcast: () =>
    request<{ ended: boolean }>('/api/broadcasts/force-end-active', { method: 'POST' }),

  listProgrammes: () => request<{ programmes: ProgrammeRecord[] }>('/api/programmes'),

  createProgramme: (payload: Partial<ProgrammeRecord>) =>
    request<{ programme: ProgrammeRecord }>('/api/programmes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteProgramme: (id: string) =>
    request<{ deleted: boolean }>(`/api/programmes/${id}`, { method: 'DELETE' }),

  listAnnouncements: (activeOnly = false) =>
    request<{ announcements: AnnouncementRecord[] }>(
      `/api/announcements${activeOnly ? '?active=true' : ''}`
    ),

  createAnnouncement: (payload: {
    title: string;
    message: string;
    priority: 'info' | 'important' | 'urgent';
  }) =>
    request<{ announcement: AnnouncementRecord }>('/api/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAnnouncement: (id: string) =>
    request<{ deleted: boolean }>(`/api/announcements/${id}`, { method: 'DELETE' }),

  getSettings: () => request<{ settings: StationSettings }>('/api/settings'),

  updateSettings: (payload: Partial<StationSettings>) =>
    request<{ settings: StationSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  listBroadcasters: () => request<{ broadcasters: BroadcasterRecord[] }>('/api/broadcasters'),

  createBroadcaster: (payload: { name: string; email: string; bio?: string }) =>
    request<{ broadcaster: BroadcasterRecord }>('/api/broadcasters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBroadcaster: (id: string, payload: Partial<BroadcasterRecord>) =>
    request<{ updated: boolean }>(`/api/broadcasters/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteBroadcaster: (id: string) =>
    request<{ deleted: boolean }>(`/api/broadcasters/${id}`, { method: 'DELETE' }),

  getAnalytics: () =>
    request<{
      summary: {
        totalListeners: number;
        currentLiveListeners: number;
        totalBroadcasts: number;
        totalListeningHours: number;
        activeBroadcaster: {
          name: string;
          programmeName: string;
          status: string;
          startedAt: string;
        } | null;
        streamHealth: StreamHealth | null;
      };
      geoStats: Record<string, number>;
      attendanceLog?: Array<{
        id: string;
        broadcastId: string | null;
        displayName: string;
        connectedAt: string;
        disconnectedAt: string | null;
        durationSeconds: number;
        active: boolean;
      }>;
      analytics?: Array<{
        id: string;
        broadcastId: string;
        programmeName: string;
        hostName: string;
        date: string;
        durationSeconds: number;
        peakListeners: number;
        averageListeners: number;
        totalListeningHours: number;
        geoBreakdown: Record<string, number>;
      }>;
      liveListenersList?: Array<{
        id: string;
        name: string;
        connectedAt: string;
        durationSeconds: number;
        listening: boolean;
      }>;
      speakerActivity?: SpeakerActivity | null;
      transcripts?: Array<{
        id: string;
        broadcastId: string | null;
        speaker: string;
        text: string;
        timestamp: string;
      }>;
      broadcasts: BroadcastRecord[];
    }>('/api/analytics'),

  listenerHeartbeat: (payload: {
    listenerId: string;
    displayName?: string;
    geoConsent: boolean;
    country?: string;
    city?: string;
  }) =>
    request<{ listenerId: string; liveListeners: number }>('/api/listeners/heartbeat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listenerLeave: (listenerId: string, durationSeconds?: number) =>
    request<{ ok: boolean }>('/api/listeners/leave', {
      method: 'POST',
      body: JSON.stringify({ listenerId, durationSeconds }),
    }),
};

export function createSignalingSocket(): WebSocket {
  if (API_BASE) {
    const wsUrl = API_BASE.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return new WebSocket(`${wsUrl}/ws`);
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return new WebSocket(`${protocol}//${window.location.host}/ws`);
}

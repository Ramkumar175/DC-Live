export type UserRole = 'admin' | 'broadcaster' | 'listener';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
}

export type BroadcastStatus = 'live' | 'paused' | 'ended';

export interface BroadcastRecord {
  id: string;
  roomName: string;
  programmeId?: string;
  programmeName: string;
  category?: string;
  hostUid: string;
  hostName: string;
  status: BroadcastStatus;
  startTime: string;
  endTime?: string;
  durationSeconds: number;
  peakListeners: number;
  averageListeners: number;
  consentConfirmed: boolean;
  recordingConsented: boolean;
  sourceType: 'google-meet-tab';
  meetUrl?: string;
}

export interface TranscriptEntry {
  id: string;
  broadcastId: string | null;
  speaker: string;
  text: string;
  timestamp: string;
}

export interface SpeakerActivity {
  activeSpeaker: 'host' | 'guest' | 'both' | 'silent';
  hostName: string;
  guestName: string;
  hostLevel: number;
  guestLevel: number;
  hostSpeakingSeconds: number;
  guestSpeakingSeconds: number;
  updatedAt: string;
}

export interface ProgrammeRecord {
  id: string;
  title: string;
  description: string;
  broadcasterName: string;
  startTime: string;
  durationMinutes: number;
  category: string;
  imageUrl?: string;
  status: 'upcoming' | 'live' | 'completed';
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  message: string;
  priority: 'info' | 'important' | 'urgent';
  active: boolean;
  createdBy: string;
  createdAt: string;
}

export interface BroadcasterRecord {
  id: string;
  uid: string;
  name: string;
  email: string;
  bio?: string;
  approved: boolean;
  active: boolean;
  totalBroadcasts: number;
  createdAt: string;
}

export interface StationSettings {
  id: 'default';
  stationName: string;
  tagline: string;
  website: string;
  activeBroadcastId: string | null;
  livekitRoomName: string;
  chatEnabled: boolean;
  geoAnalyticsEnabled: boolean;
  maintenanceMode: boolean;
  targetBitrateKbps: number;
}

export interface StreamHealth {
  bitrateKbps: number;
  latencyMs: number;
  connectionQuality: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  role: UserRole;
  text: string;
  timestamp: string;
}

export interface InfraHealth {
  status: 'ok' | 'degraded';
  transport: string;
  infrastructure: {
    supabase: { configured: boolean; error: string | null };
  };
  realtime: {
    liveListeners: number;
    streamHealth: StreamHealth | null;
  };
}

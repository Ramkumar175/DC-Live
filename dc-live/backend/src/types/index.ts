export type UserRole = 'admin' | 'broadcaster' | 'listener';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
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
  updatedAt: string;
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
  listenerSamplesSum: number;
  listenerSamplesCount: number;
  consentConfirmed: boolean;
  recordingConsented: boolean;
  sourceType: 'google-meet-tab';
  meetUrl?: string;
  bitrateKbps?: number;
  latencyMs?: number;
  connectionQuality?: string;
}

export interface ProgrammeRecord {
  id: string;
  title: string;
  description: string;
  broadcasterId?: string;
  broadcasterName: string;
  startTime: string;
  durationMinutes: number;
  category: string;
  imageUrl?: string;
  status: 'upcoming' | 'live' | 'completed';
  createdAt: string;
  updatedAt: string;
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
  updatedAt: string;
}

export interface ListenerSession {
  id: string;
  broadcastId: string | null;
  connectedAt: string;
  lastHeartbeatAt: string;
  disconnectedAt?: string;
  country?: string;
  city?: string;
  geoConsent: boolean;
  active: boolean;
}

export interface BroadcastAnalyticsRecord {
  id: string;
  broadcastId: string;
  programmeName: string;
  hostName: string;
  date: string;
  durationSeconds: number;
  totalUniqueListeners: number;
  peakListeners: number;
  averageListeners: number;
  totalListeningHours: number;
  geoBreakdown: Record<string, number>;
}

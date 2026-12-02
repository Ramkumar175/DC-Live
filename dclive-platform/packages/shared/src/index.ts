export const BRAND = {
  name: 'DCLive',
  tagline: 'We Care... We Share... & We Are on Air!',
  domain: 'https://dclive.in',
  bundleId: 'in.dclive.app',
} as const;

export type AppRole =
  | 'super_admin'
  | 'admin'
  | 'radio_manager'
  | 'broadcaster'
  | 'host'
  | 'listener';

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  radio_manager: 'Radio Manager',
  broadcaster: 'Broadcaster',
  host: 'Host',
  listener: 'Listener',
};

export function canBroadcast(role: AppRole): boolean {
  return ['super_admin', 'admin', 'radio_manager', 'broadcaster', 'host'].includes(role);
}

export function isAdminRole(role: AppRole): boolean {
  return ['super_admin', 'admin', 'radio_manager'].includes(role);
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: AppRole;
  avatarUrl?: string;
  createdAt: string;
}

export type BroadcastStatus = 'live' | 'paused' | 'ended';
export type BroadcastMode = 'audio' | 'video' | 'audio_video' | 'google_meet';

export interface BroadcastItem {
  id: string;
  title: string;
  hostId: string;
  hostName: string;
  mode: BroadcastMode;
  status: BroadcastStatus;
  hlsUrl?: string;
  webrtcRoom?: string;
  startedAt: string;
  endedAt?: string;
  durationSeconds: number;
  peakListeners: number;
  recordingEnabled: boolean;
}

export interface ScheduleItem {
  id: string;
  title: string;
  description: string;
  hostName: string;
  scheduledAt: string;
  durationMinutes: number;
  category: string;
  status: 'upcoming' | 'live' | 'completed';
}

export interface ChatMessageItem {
  id: string;
  broadcastId?: string;
  senderName: string;
  message: string;
  createdAt: string;
}

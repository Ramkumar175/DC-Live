import { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';
import { BroadcastRecord } from '../types';

interface ClientMeta {
  id: string;
  role: 'listener' | 'broadcaster' | 'admin';
  name: string;
  connectedAt: string;
  listening: boolean;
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

export interface ChatMessage {
  id: string;
  sender: string;
  role: 'listener' | 'broadcaster' | 'admin';
  text: string;
  timestamp: string;
}

export interface TranscriptEntry {
  id: string;
  broadcastId: string | null;
  speaker: string;
  text: string;
  timestamp: string;
}

const clients = new Map<WebSocket, ClientMeta>();
const socketById = new Map<string, WebSocket>();
const recentChat: ChatMessage[] = [];
const recentTranscripts: TranscriptEntry[] = [];
const MAX_CHAT_HISTORY = 50;

let activeBroadcasterSocket: WebSocket | null = null;
let currentActiveBroadcast: BroadcastRecord | null = null;
let wss: WebSocketServer | null = null;
let latestStreamHealth: {
  bitrateKbps: number;
  latencyMs: number;
  connectionQuality: string;
  updatedAt: string;
} | null = null;
let latestSpeakerActivity: SpeakerActivity | null = null;

export function getLiveWsListenerCount(): number {
  let count = 0;
  for (const meta of clients.values()) {
    if (meta.role === 'listener') count++;
  }
  return count;
}

export function getLatestStreamHealth() {
  return latestStreamHealth;
}

export function getRecentTranscripts(): TranscriptEntry[] {
  return recentTranscripts;
}

export function getLatestSpeakerActivity(): SpeakerActivity | null {
  return latestSpeakerActivity;
}

export function getConnectedListenersSnapshot() {
  const now = Date.now();
  const list: Array<{
    id: string;
    name: string;
    connectedAt: string;
    durationSeconds: number;
    listening: boolean;
  }> = [];
  for (const meta of clients.values()) {
    if (meta.role === 'listener') {
      list.push({
        id: meta.id,
        name: meta.name,
        connectedAt: meta.connectedAt,
        durationSeconds: Math.max(
          0,
          Math.round((now - new Date(meta.connectedAt).getTime()) / 1000)
        ),
        listening: meta.listening,
      });
    }
  }
  return list;
}

function sendJson(ws: WebSocket | null | undefined, payload: unknown): void {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastJson(payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const ws of clients.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(encoded);
    }
  }
}

export function getCurrentActiveBroadcast(): BroadcastRecord | null {
  return currentActiveBroadcast;
}

export function isBroadcasterSocketConnected(): boolean {
  return Boolean(
    activeBroadcasterSocket && activeBroadcasterSocket.readyState === WebSocket.OPEN
  );
}

export function emitBroadcastStatus(broadcast: BroadcastRecord | null): void {
  currentActiveBroadcast = broadcast;
  broadcastJson({
    type: 'broadcast_status',
    broadcast,
  });
}

export function emitAnnouncement(announcement: unknown): void {
  broadcastJson({
    type: 'announcement',
    announcement,
  });
}

export function emitListenerCount(): void {
  broadcastJson({
    type: 'listener_count',
    count: getLiveWsListenerCount(),
  });
}

export function initWebSocketServer(server: HttpServer): WebSocketServer {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = uuidv4();
    clients.set(ws, {
      id: clientId,
      role: 'listener',
      name: 'Listener',
      connectedAt: new Date().toISOString(),
      listening: false,
    });
    socketById.set(clientId, ws);

    sendJson(ws, {
      type: 'init',
      clientId,
      listenerCount: getLiveWsListenerCount(),
      activeBroadcast: currentActiveBroadcast,
      recentChat,
      recentTranscripts,
      streamHealth: latestStreamHealth,
    });

    emitListenerCount();

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        const meta = clients.get(ws);
        if (!meta) return;

        switch (msg.type) {
          case 'identify': {
            const role = msg.role;
            if (role === 'listener' || role === 'broadcaster' || role === 'admin') {
              meta.role = role;
              if (role === 'broadcaster') {
                activeBroadcasterSocket = ws;
              }
            }
            if (typeof msg.name === 'string' && msg.name.trim()) {
              meta.name = msg.name.trim().slice(0, 40);
            }
            if (typeof msg.listening === 'boolean') {
              meta.listening = msg.listening;
            }
            emitListenerCount();
            break;
          }

          // Native WebRTC Signaling: Listener requests live Google Meet audio stream from Broadcaster
          case 'webrtc_join': {
            if (!activeBroadcasterSocket || activeBroadcasterSocket.readyState !== WebSocket.OPEN) {
              sendJson(ws, {
                type: 'webrtc_error',
                error: 'No active broadcaster stream is currently connected.',
              });
              return;
            }
            sendJson(activeBroadcasterSocket, {
              type: 'webrtc_listener_joined',
              listenerId: meta.id,
            });
            break;
          }

          case 'webrtc_leave': {
            if (activeBroadcasterSocket && activeBroadcasterSocket.readyState === WebSocket.OPEN) {
              sendJson(activeBroadcasterSocket, {
                type: 'webrtc_listener_left',
                listenerId: meta.id,
              });
            }
            break;
          }

          // Broadcaster -> specific Listener SDP Offer
          case 'webrtc_offer': {
            if (ws !== activeBroadcasterSocket) return;
            const targetId = String(msg.listenerId || '');
            const targetWs = socketById.get(targetId);
            sendJson(targetWs, {
              type: 'webrtc_offer',
              sdp: msg.sdp,
              broadcasterId: meta.id,
            });
            break;
          }

          // Listener -> Broadcaster SDP Answer
          case 'webrtc_answer': {
            sendJson(activeBroadcasterSocket, {
              type: 'webrtc_answer',
              listenerId: meta.id,
              sdp: msg.sdp,
            });
            break;
          }

          // Bidirectional ICE candidates
          case 'webrtc_ice': {
            if (ws === activeBroadcasterSocket) {
              const targetId = String(msg.listenerId || '');
              const targetWs = socketById.get(targetId);
              sendJson(targetWs, {
                type: 'webrtc_ice',
                candidate: msg.candidate,
              });
            } else {
              sendJson(activeBroadcasterSocket, {
                type: 'webrtc_ice',
                listenerId: meta.id,
                candidate: msg.candidate,
              });
            }
            break;
          }

          case 'chat': {
            if (typeof msg.text !== 'string') return;
            const cleanText = msg.text.trim().slice(0, 400);
            if (!cleanText) return;
            const sender =
              typeof msg.sender === 'string' && msg.sender.trim()
                ? msg.sender.trim().slice(0, 40)
                : meta.name;

            const chatEntry: ChatMessage = {
              id: uuidv4(),
              sender,
              role: meta.role,
              text: cleanText,
              timestamp: new Date().toISOString(),
            };
            recentChat.push(chatEntry);
            if (recentChat.length > MAX_CHAT_HISTORY) {
              recentChat.shift();
            }
            broadcastJson({ type: 'chat_message', message: chatEntry });
            break;
          }

          case 'stream_health': {
            if (meta.role !== 'broadcaster' && meta.role !== 'admin') return;
            latestStreamHealth = {
              bitrateKbps: Number(msg.bitrateKbps) || 0,
              latencyMs: Number(msg.latencyMs) || 0,
              connectionQuality: String(msg.connectionQuality || 'unknown'),
              updatedAt: new Date().toISOString(),
            };
            broadcastJson({
              type: 'stream_health',
              ...latestStreamHealth,
            });
            break;
          }

          case 'transcript': {
            if (meta.role !== 'broadcaster' && meta.role !== 'admin') return;
            if (typeof msg.text !== 'string' || !msg.text.trim()) return;
            const entry: TranscriptEntry = {
              id: uuidv4(),
              broadcastId: currentActiveBroadcast?.id || null,
              speaker:
                typeof msg.speaker === 'string' && msg.speaker.trim()
                  ? msg.speaker.trim().slice(0, 60)
                  : meta.name,
              text: msg.text.trim().slice(0, 1000),
              timestamp: new Date().toISOString(),
            };
            recentTranscripts.push(entry);
            if (recentTranscripts.length > 100) {
              recentTranscripts.shift();
            }
            if (isSupabaseConfigured()) {
              const supabase = getSupabaseAdmin();
              void supabase
                .from('broadcast_transcripts')
                .insert({
                  id: entry.id,
                  broadcast_id: entry.broadcastId,
                  speaker: entry.speaker,
                  text: entry.text,
                  created_at: entry.timestamp,
                })
                .then(() => {});
            }
            broadcastJson({ type: 'transcript_entry', entry });
            break;
          }

          case 'speaker_activity': {
            if (meta.role !== 'broadcaster' && meta.role !== 'admin') return;
            latestSpeakerActivity = {
              activeSpeaker:
                msg.activeSpeaker === 'host' ||
                msg.activeSpeaker === 'guest' ||
                msg.activeSpeaker === 'both'
                  ? msg.activeSpeaker
                  : 'silent',
              hostName: String(msg.hostName || 'DC Live').slice(0, 60),
              guestName: String(msg.guestName || 'Google Meet Guest').slice(0, 60),
              hostLevel: Number(msg.hostLevel) || 0,
              guestLevel: Number(msg.guestLevel) || 0,
              hostSpeakingSeconds: Number(msg.hostSpeakingSeconds) || 0,
              guestSpeakingSeconds: Number(msg.guestSpeakingSeconds) || 0,
              updatedAt: new Date().toISOString(),
            };
            broadcastJson({
              type: 'speaker_activity',
              activity: latestSpeakerActivity,
            });
            break;
          }

          case 'ping': {
            sendJson(ws, { type: 'pong', timestamp: Date.now() });
            break;
          }
        }
      } catch {
        // Ignore malformed JSON frames
      }
    });

    const cleanup = () => {
      const meta = clients.get(ws);
      if (meta) {
        socketById.delete(meta.id);
        if (ws === activeBroadcasterSocket) {
          activeBroadcasterSocket = null;
          if (currentActiveBroadcast) {
            emitBroadcastStatus(null);
          }
        } else if (activeBroadcasterSocket && activeBroadcasterSocket.readyState === WebSocket.OPEN) {
          sendJson(activeBroadcasterSocket, {
            type: 'webrtc_listener_left',
            listenerId: meta.id,
          });
        }
      }
      clients.delete(ws);
      emitListenerCount();
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  return wss;
}

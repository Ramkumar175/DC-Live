import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { WebSocket, WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';

dotenv.config();

const PORT = Number(process.env.PORT || 8080);
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

let supabaseAdmin: SupabaseClient | null = null;
if (isSupabaseConfigured) {
  supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export const app = express();
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    max: 120,
  })
);

interface ClientMeta {
  id: string;
  role: string;
  name: string;
}

const clients = new Map<WebSocket, ClientMeta>();
const socketById = new Map<string, WebSocket>();
let activeBroadcasterWs: WebSocket | null = null;
let currentActiveBroadcast: Record<string, unknown> | null = null;

function getLiveListenerCount(): number {
  let count = 0;
  for (const m of clients.values()) {
    if (m.role === 'listener') count++;
  }
  return count;
}

function broadcastJson(payload: unknown): void {
  const raw = JSON.stringify(payload);
  for (const ws of clients.keys()) {
    if (ws.readyState === WebSocket.OPEN) ws.send(raw);
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: isSupabaseConfigured ? 'ok' : 'degraded',
    service: 'DCLive Multi-Platform API',
    tagline: 'We Care... We Share... & We Are on Air!',
    supabaseConfigured: isSupabaseConfigured,
    liveListeners: getLiveListenerCount(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/broadcasts/active', async (_req, res) => {
  if (supabaseAdmin) {
    const { data } = await supabaseAdmin
      .from('broadcasts')
      .select('*')
      .in('status', ['live', 'paused'])
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) {
      res.json({ broadcast: data, liveListeners: getLiveListenerCount() });
      return;
    }
  }
  res.json({ broadcast: currentActiveBroadcast, liveListeners: getLiveListenerCount() });
});

app.get('/api/schedules', async (_req, res) => {
  if (!supabaseAdmin) {
    res.json({ schedules: [] });
    return;
  }
  const { data } = await supabaseAdmin
    .from('schedules')
    .select('*')
    .order('scheduled_at', { ascending: true });
  res.json({ schedules: data || [] });
});

app.post('/api/broadcasts/start', async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Supabase is not configured.' });
    return;
  }
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace('Bearer ', '').trim();
  if (!token) {
    res.status(401).json({ error: 'Missing Bearer token' });
    return;
  }
  const { data: userData, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !userData.user) {
    res.status(401).json({ error: 'Invalid session' });
    return;
  }

  const { title = 'DCLive Live Broadcast', mode = 'audio_video', consentConfirmed } = req.body || {};
  if (consentConfirmed !== true) {
    res.status(400).json({ error: 'Consent confirmation is required before broadcasting.' });
    return;
  }

  const { data: created, error: insertErr } = await supabaseAdmin
    .from('broadcasts')
    .insert({
      title,
      host_id: userData.user.id,
      host_name: userData.user.email || 'DCLive Host',
      mode,
      status: 'live',
      consent_confirmed: true,
    })
    .select()
    .single();

  if (insertErr) {
    res.status(500).json({ error: insertErr.message });
    return;
  }

  currentActiveBroadcast = created;
  broadcastJson({ type: 'broadcast_status', broadcast: created });
  res.status(201).json({ broadcast: created });
});

app.post('/api/broadcasts/:id/stop', async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Supabase is not configured.' });
    return;
  }
  const { data: updated } = await supabaseAdmin
    .from('broadcasts')
    .update({ status: 'ended', ended_at: new Date().toISOString() })
    .eq('id', String(req.params.id))
    .select()
    .single();

  currentActiveBroadcast = null;
  broadcastJson({ type: 'broadcast_status', broadcast: null });
  res.json({ broadcast: updated });
});

app.get('/api/analytics', async (req, res) => {
  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Supabase is not configured.' });
    return;
  }
  const [profilesRes, broadcastsRes, listenersRes] = await Promise.all([
    supabaseAdmin.from('profiles').select('id, role, is_active'),
    supabaseAdmin.from('broadcasts').select('*').order('started_at', { ascending: false }).limit(50),
    supabaseAdmin.from('listeners').select('id, duration_seconds, is_active'),
  ]);

  const profiles = profilesRes.data || [];
  const broadcasts = broadcastsRes.data || [];
  const listeners = listenersRes.data || [];
  const totalSeconds = broadcasts.reduce((sum, b) => sum + (b.duration_seconds || 0), 0);

  res.json({
    kpis: {
      totalRegisteredUsers: profiles.length,
      activeListeners: getLiveListenerCount(),
      liveBroadcasts: broadcasts.filter((b) => b.status === 'live').length,
      totalStreamingHours: Math.round((totalSeconds / 3600) * 100) / 100,
      currentViewers: listeners.filter((l) => l.is_active).length,
    },
    broadcasts,
  });
});

export function createServer() {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const id = uuidv4();
    clients.set(ws, { id, role: 'listener', name: 'Listener' });
    socketById.set(id, ws);

    ws.send(
      JSON.stringify({
        type: 'init',
        clientId: id,
        listenerCount: getLiveListenerCount(),
        activeBroadcast: currentActiveBroadcast,
      })
    );
    broadcastJson({ type: 'listener_count', count: getLiveListenerCount() });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, any>;
        const meta = clients.get(ws);
        if (!meta) return;

        if (msg.type === 'identify') {
          meta.role = String(msg.role || 'listener');
          meta.name = String(msg.name || 'Listener').slice(0, 50);
          if (meta.role === 'broadcaster' || meta.role === 'host') {
            activeBroadcasterWs = ws;
          }
          broadcastJson({ type: 'listener_count', count: getLiveListenerCount() });
        } else if (msg.type === 'webrtc_join' && activeBroadcasterWs?.readyState === WebSocket.OPEN) {
          activeBroadcasterWs.send(
            JSON.stringify({ type: 'webrtc_listener_joined', listenerId: meta.id })
          );
        } else if (msg.type === 'webrtc_offer' && ws === activeBroadcasterWs) {
          const target = socketById.get(String(msg.listenerId || ''));
          if (target?.readyState === WebSocket.OPEN) {
            target.send(JSON.stringify({ type: 'webrtc_offer', sdp: msg.sdp }));
          }
        } else if (msg.type === 'webrtc_answer' && activeBroadcasterWs?.readyState === WebSocket.OPEN) {
          activeBroadcasterWs.send(
            JSON.stringify({ type: 'webrtc_answer', listenerId: meta.id, sdp: msg.sdp })
          );
        } else if (msg.type === 'webrtc_ice') {
          if (ws === activeBroadcasterWs) {
            const target = socketById.get(String(msg.listenerId || ''));
            if (target?.readyState === WebSocket.OPEN) {
              target.send(JSON.stringify({ type: 'webrtc_ice', candidate: msg.candidate }));
            }
          } else if (activeBroadcasterWs?.readyState === WebSocket.OPEN) {
            activeBroadcasterWs.send(
              JSON.stringify({ type: 'webrtc_ice', listenerId: meta.id, candidate: msg.candidate })
            );
          }
        } else if (msg.type === 'chat' && typeof msg.text === 'string' && msg.text.trim()) {
          broadcastJson({
            type: 'chat_message',
            message: {
              id: uuidv4(),
              senderName: String(msg.sender || meta.name).slice(0, 40),
              message: msg.text.trim().slice(0, 400),
              createdAt: new Date().toISOString(),
            },
          });
        }
      } catch {
        // ignore malformed frames
      }
    });

    const cleanup = () => {
      const meta = clients.get(ws);
      if (meta) {
        socketById.delete(meta.id);
        if (ws === activeBroadcasterWs) {
          activeBroadcasterWs = null;
          currentActiveBroadcast = null;
          broadcastJson({ type: 'broadcast_status', broadcast: null });
        }
      }
      clients.delete(ws);
      broadcastJson({ type: 'listener_count', count: getLiveListenerCount() });
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  return server;
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`[DCLive API] Running on http://localhost:${PORT}`);
  });
}

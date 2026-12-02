import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env';
import { getLatestStreamHealth, getLiveWsListenerCount } from '../ws/signaling';

const router = Router();

router.get('/', (_req, res) => {
  const supabaseReady = isSupabaseConfigured();

  res.json({
    status: supabaseReady ? 'ok' : 'degraded',
    service: 'DC LIVE – DesiCrew Online Radio API',
    website: 'https://dclive.in',
    timestamp: new Date().toISOString(),
    transport: 'Native WebRTC (Google Meet Tab Audio -> WebSocket Signaling -> Listeners)',
    infrastructure: {
      supabase: {
        configured: supabaseReady,
        error: supabaseReady
          ? null
          : 'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.',
      },
    },
    realtime: {
      liveListeners: getLiveWsListenerCount(),
      streamHealth: getLatestStreamHealth(),
    },
  });
});

export default router;

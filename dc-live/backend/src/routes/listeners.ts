import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';
import { getActiveBroadcast, upsertListenerSession } from '../services/store';
import { getCurrentActiveBroadcast, getLiveWsListenerCount } from '../ws/signaling';

const router = Router();

router.post('/heartbeat', async (req, res) => {
  try {
    const { listenerId, displayName, geoConsent, country, city } = req.body || {};
    const id = typeof listenerId === 'string' && listenerId.trim() ? listenerId.trim() : uuidv4();
    const activeBroadcast = (await getActiveBroadcast()) || getCurrentActiveBroadcast();
    const now = new Date().toISOString();

    await upsertListenerSession({
      id,
      broadcastId: activeBroadcast?.id || null,
      connectedAt: now,
      lastHeartbeatAt: now,
      geoConsent: Boolean(geoConsent),
      country: geoConsent && typeof country === 'string' ? country.slice(0, 64) : undefined,
      city: geoConsent && typeof city === 'string' ? city.slice(0, 64) : undefined,
      active: true,
    });

    if (isSupabaseConfigured() && typeof displayName === 'string' && displayName.trim()) {
      const supabase = getSupabaseAdmin();
      await supabase
        .from('listeners')
        .update({ display_name: displayName.trim().slice(0, 60) })
        .eq('id', id);
    }

    res.json({
      listenerId: id,
      liveListeners: getLiveWsListenerCount(),
    });
  } catch {
    res.status(500).json({ error: 'Failed to record listener heartbeat' });
  }
});

router.post('/leave', async (req, res) => {
  try {
    const { listenerId, durationSeconds } = req.body || {};
    if (typeof listenerId === 'string' && listenerId.trim()) {
      const now = new Date().toISOString();
      await upsertListenerSession({
        id: listenerId.trim(),
        broadcastId: null,
        connectedAt: now,
        lastHeartbeatAt: now,
        disconnectedAt: now,
        geoConsent: false,
        active: false,
      });
      if (isSupabaseConfigured() && typeof durationSeconds === 'number') {
        const supabase = getSupabaseAdmin();
        await supabase
          .from('listeners')
          .update({ duration_seconds: Math.max(0, Math.round(durationSeconds)) })
          .eq('id', listenerId.trim());
      }
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to record listener disconnect' });
  }
});

export default router;

import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';
import { requireAuth, requireRole } from '../middleware/auth';
import {
  getActiveBroadcast,
  listBroadcastAnalytics,
  listBroadcasts,
} from '../services/store';
import {
  getConnectedListenersSnapshot,
  getLatestSpeakerActivity,
  getLatestStreamHealth,
  getLiveWsListenerCount,
  getRecentTranscripts,
} from '../ws/signaling';

const router = Router();

router.get('/', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const [activeBroadcast, broadcasts, analytics] = await Promise.all([
      getActiveBroadcast(),
      listBroadcasts(100),
      listBroadcastAnalytics(50),
    ]);

    const totalBroadcasts = broadcasts.length;
    const totalListeningHours =
      Math.round(
        analytics.reduce((acc, item) => acc + (item.totalListeningHours || 0), 0) * 100
      ) / 100;

    const totalListeners = broadcasts.reduce((acc, b) => acc + (b.peakListeners || 0), 0);

    const geoStats: Record<string, number> = {};
    let attendanceLog: Array<{
      id: string;
      broadcastId: string | null;
      displayName: string;
      connectedAt: string;
      disconnectedAt: string | null;
      durationSeconds: number;
      active: boolean;
    }> = [];

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      const { data: listeners } = await supabase
        .from('listeners')
        .select('*')
        .order('connected_at', { ascending: false })
        .limit(200);
      for (const row of listeners || []) {
        if (row.geo_consent) {
          const region = row.country || 'Unknown';
          geoStats[region] = (geoStats[region] || 0) + 1;
        }
        attendanceLog.push({
          id: row.id,
          broadcastId: row.broadcast_id || null,
          displayName: row.display_name || 'Listener',
          connectedAt: row.connected_at,
          disconnectedAt: row.disconnected_at || null,
          durationSeconds: row.duration_seconds ?? 0,
          active: Boolean(row.active),
        });
      }
    }

    let transcripts = getRecentTranscripts();
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      const { data: dbTranscripts } = await supabase
        .from('broadcast_transcripts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (dbTranscripts && dbTranscripts.length > 0) {
        transcripts = dbTranscripts.map((t) => ({
          id: t.id,
          broadcastId: t.broadcast_id || null,
          speaker: t.speaker,
          text: t.text,
          timestamp: t.created_at,
        }));
      }
    }

    res.json({
      summary: {
        totalListeners,
        currentLiveListeners: getLiveWsListenerCount(),
        totalBroadcasts,
        totalListeningHours,
        activeBroadcaster: activeBroadcast
          ? {
              name: activeBroadcast.hostName,
              programmeName: activeBroadcast.programmeName,
              status: activeBroadcast.status,
              startedAt: activeBroadcast.startTime,
            }
          : null,
        streamHealth: getLatestStreamHealth(),
      },
      geoStats,
      attendanceLog,
      liveListenersList: getConnectedListenersSnapshot(),
      speakerActivity: getLatestSpeakerActivity(),
      transcripts,
      broadcasts,
      analytics,
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to compute analytics',
      details: err instanceof Error ? err.message : undefined,
    });
  }
});

export default router;

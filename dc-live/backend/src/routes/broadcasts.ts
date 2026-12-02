import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { isSupabaseConfigured } from '../config/env';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth';
import {
  getActiveBroadcast,
  getBroadcastById,
  listBroadcasts,
  saveBroadcast,
  saveBroadcastAnalytics,
  updateStationSettings,
} from '../services/store';
import { BroadcastRecord } from '../types';
import {
  emitBroadcastStatus,
  getCurrentActiveBroadcast,
  getLatestStreamHealth,
  getLiveWsListenerCount,
  isBroadcasterSocketConnected,
} from '../ws/signaling';

const router = Router();

router.get('/active', async (_req, res) => {
  try {
    const dbBroadcast = await getActiveBroadcast();
    const broadcast = dbBroadcast || getCurrentActiveBroadcast();
    res.json({
      broadcast,
      liveListenerCount: getLiveWsListenerCount(),
      streamHealth: getLatestStreamHealth(),
    });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to fetch active broadcast',
      details: err instanceof Error ? err.message : undefined,
    });
  }
});

router.get('/', async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const broadcasts = await listBroadcasts(limit);
    res.json({ broadcasts });
  } catch (err) {
    res.status(500).json({
      error: 'Failed to fetch broadcast history',
      details: err instanceof Error ? err.message : undefined,
    });
  }
});

router.post(
  '/start',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (req: AuthenticatedRequest, res) => {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ error: 'Supabase database is not configured on the backend.' });
      return;
    }

    try {
      const existing = (await getActiveBroadcast()) || getCurrentActiveBroadcast();
      if (existing) {
        if (isBroadcasterSocketConnected()) {
          res.status(409).json({
            error: `A broadcast ("${existing.programmeName}" by ${existing.hostName}) is already on air. End it before starting a new broadcast.`,
            code: 'DUPLICATE_BROADCAST',
            activeBroadcast: existing,
          });
          return;
        }
        // Previous broadcast is orphaned (no active broadcaster socket) -> auto-end it
        const endIso = new Date().toISOString();
        await saveBroadcast({
          ...existing,
          status: 'ended',
          endTime: endIso,
        });
        await updateStationSettings({ activeBroadcastId: null });
        emitBroadcastStatus(null);
      }

      const { programmeId, programmeName, category, consentConfirmed, recordingConsented, meetUrl } =
        req.body || {};

      if (consentConfirmed !== true) {
        res.status(400).json({
          error:
            'Broadcaster consent confirmation is required before going live. Confirm that Google Meet participants are informed.',
        });
        return;
      }

      const user = req.user!;
      const now = new Date().toISOString();

      const record: BroadcastRecord = {
        id: uuidv4(),
        roomName: 'dclive-main-studio',
        programmeId: typeof programmeId === 'string' ? programmeId : undefined,
        programmeName:
          typeof programmeName === 'string' && programmeName.trim()
            ? programmeName.trim()
            : 'DC Live Community Radio',
        category: typeof category === 'string' && category.trim() ? category.trim() : 'Live Talk',
        hostUid: user.uid,
        hostName: user.displayName || user.email,
        status: 'live',
        startTime: now,
        durationSeconds: 0,
        peakListeners: getLiveWsListenerCount(),
        averageListeners: getLiveWsListenerCount(),
        listenerSamplesSum: getLiveWsListenerCount(),
        listenerSamplesCount: 1,
        consentConfirmed: true,
        recordingConsented: Boolean(recordingConsented),
        sourceType: 'google-meet-tab',
        meetUrl: typeof meetUrl === 'string' && meetUrl.trim() ? meetUrl.trim() : undefined,
      };

      await saveBroadcast(record);
      await updateStationSettings({ activeBroadcastId: record.id });
      emitBroadcastStatus(record);

      res.status(201).json({ broadcast: record });
    } catch (err) {
      res.status(500).json({
        error: 'Failed to start broadcast',
        details: err instanceof Error ? err.message : undefined,
      });
    }
  }
);

router.post(
  '/force-end-active',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (_req, res) => {
    try {
      const existing = (await getActiveBroadcast()) || getCurrentActiveBroadcast();
      if (existing) {
        await saveBroadcast({
          ...existing,
          status: 'ended',
          endTime: new Date().toISOString(),
        });
      }
      await updateStationSettings({ activeBroadcastId: null });
      emitBroadcastStatus(null);
      res.json({ ended: true });
    } catch {
      res.status(500).json({ error: 'Failed to clear active broadcast' });
    }
  }
);

router.post(
  '/:id/pause',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (req: AuthenticatedRequest, res) => {
    try {
      const broadcast = (await getBroadcastById(String(req.params.id))) || getCurrentActiveBroadcast();
      if (!broadcast) {
        res.status(404).json({ error: 'Broadcast not found' });
        return;
      }
      if (broadcast.hostUid !== req.user!.uid && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'Only the active host or an admin can pause this broadcast' });
        return;
      }
      const updated: BroadcastRecord = { ...broadcast, status: 'paused' };
      await saveBroadcast(updated);
      emitBroadcastStatus(updated);
      res.json({ broadcast: updated });
    } catch {
      res.status(500).json({ error: 'Failed to pause broadcast' });
    }
  }
);

router.post(
  '/:id/resume',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (req: AuthenticatedRequest, res) => {
    try {
      const broadcast = (await getBroadcastById(String(req.params.id))) || getCurrentActiveBroadcast();
      if (!broadcast) {
        res.status(404).json({ error: 'Broadcast not found' });
        return;
      }
      if (broadcast.hostUid !== req.user!.uid && req.user!.role !== 'admin') {
        res
          .status(403)
          .json({ error: 'Only the active host or an admin can resume this broadcast' });
        return;
      }
      const updated: BroadcastRecord = { ...broadcast, status: 'live' };
      await saveBroadcast(updated);
      emitBroadcastStatus(updated);
      res.json({ broadcast: updated });
    } catch {
      res.status(500).json({ error: 'Failed to resume broadcast' });
    }
  }
);

router.post(
  '/:id/stop',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (req: AuthenticatedRequest, res) => {
    try {
      const broadcast = (await getBroadcastById(String(req.params.id))) || getCurrentActiveBroadcast();
      if (!broadcast) {
        res.status(404).json({ error: 'Broadcast not found' });
        return;
      }
      if (broadcast.hostUid !== req.user!.uid && req.user!.role !== 'admin') {
        res.status(403).json({ error: 'Only the active host or an admin can stop this broadcast' });
        return;
      }

      const endTime = new Date();
      const startTime = new Date(broadcast.startTime);
      const durationSeconds = Math.max(
        0,
        Math.round((endTime.getTime() - startTime.getTime()) / 1000)
      );

      const finalPeak = Math.max(broadcast.peakListeners || 0, getLiveWsListenerCount());
      const samplesCount = (broadcast.listenerSamplesCount || 0) + 1;
      const samplesSum = (broadcast.listenerSamplesSum || 0) + getLiveWsListenerCount();
      const avgListeners = Math.round((samplesSum / samplesCount) * 10) / 10;

      const updated: BroadcastRecord = {
        ...broadcast,
        status: 'ended',
        endTime: endTime.toISOString(),
        durationSeconds,
        peakListeners: finalPeak,
        averageListeners: avgListeners,
        listenerSamplesCount: samplesCount,
        listenerSamplesSum: samplesSum,
      };

      await saveBroadcast(updated);
      await updateStationSettings({ activeBroadcastId: null });

      const listeningHours = Math.round((durationSeconds / 3600) * avgListeners * 100) / 100;
      const hostSpeakingSeconds = Number(req.body?.hostSpeakingSeconds) || 0;
      const guestSpeakingSeconds = Number(req.body?.guestSpeakingSeconds) || 0;

      await saveBroadcastAnalytics({
        id: updated.id,
        broadcastId: updated.id,
        programmeName: updated.programmeName,
        hostName: updated.hostName,
        date: updated.startTime,
        durationSeconds,
        totalUniqueListeners: finalPeak,
        peakListeners: finalPeak,
        averageListeners: avgListeners,
        totalListeningHours: listeningHours,
        geoBreakdown: {
          hostSpeakingSeconds,
          guestSpeakingSeconds,
        },
      });

      emitBroadcastStatus(null);
      res.json({ broadcast: updated });
    } catch (err) {
      res.status(500).json({
        error: 'Failed to stop broadcast',
        details: err instanceof Error ? err.message : undefined,
      });
    }
  }
);

export default router;

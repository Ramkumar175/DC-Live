import { Router } from 'express';
import { isSupabaseConfigured } from '../config/env';
import { requireAuth, requireRole } from '../middleware/auth';
import { getStationSettings, updateStationSettings } from '../services/store';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const settings = await getStationSettings();
    res.json({ settings });
  } catch {
    res.status(500).json({ error: 'Failed to load station settings' });
  }
});

router.put('/', requireAuth, requireRole(['admin']), async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured' });
    return;
  }
  try {
    const updated = await updateStationSettings(req.body || {});
    res.json({ settings: updated });
  } catch {
    res.status(500).json({ error: 'Failed to update station settings' });
  }
});

export default router;

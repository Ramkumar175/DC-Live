import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { isSupabaseConfigured } from '../config/env';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth';
import { deleteAnnouncement, listAnnouncements, saveAnnouncement } from '../services/store';
import { AnnouncementRecord } from '../types';
import { emitAnnouncement } from '../ws/signaling';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const onlyActive = req.query.active === 'true';
    const announcements = await listAnnouncements(onlyActive);
    res.json({ announcements });
  } catch {
    res.status(500).json({ error: 'Failed to load announcements' });
  }
});

router.post(
  '/',
  requireAuth,
  requireRole(['admin']),
  async (req: AuthenticatedRequest, res) => {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ error: 'Supabase is not configured' });
      return;
    }

    const { title, message, priority, active } = req.body || {};
    if (!title || !message) {
      res.status(400).json({ error: 'Announcement title and message are required' });
      return;
    }

    const record: AnnouncementRecord = {
      id: uuidv4(),
      title: String(title).trim(),
      message: String(message).trim(),
      priority: priority === 'urgent' || priority === 'important' ? priority : 'info',
      active: active !== false,
      createdBy: req.user!.displayName || req.user!.email,
      createdAt: new Date().toISOString(),
    };

    await saveAnnouncement(record);
    if (record.active) {
      emitAnnouncement(record);
    }
    res.status(201).json({ announcement: record });
  }
);

router.delete('/:id', requireAuth, requireRole(['admin']), async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured' });
    return;
  }
  await deleteAnnouncement(String(req.params.id));
  res.json({ deleted: true, id: String(req.params.id) });
});

export default router;

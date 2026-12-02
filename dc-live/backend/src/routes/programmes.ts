import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { isSupabaseConfigured } from '../config/env';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth';
import { deleteProgramme, listProgrammes, saveProgramme } from '../services/store';
import { ProgrammeRecord } from '../types';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const programmes = await listProgrammes();
    res.json({ programmes });
  } catch {
    res.status(500).json({ error: 'Failed to load programmes' });
  }
});

router.post(
  '/',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (req: AuthenticatedRequest, res) => {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ error: 'Supabase is not configured' });
      return;
    }

    const { title, description, broadcasterName, startTime, durationMinutes, category, imageUrl, status } =
      req.body || {};

    if (!title || !startTime) {
      res.status(400).json({ error: 'Programme title and startTime are required' });
      return;
    }

    const now = new Date().toISOString();
    const record: ProgrammeRecord = {
      id: uuidv4(),
      title: String(title).trim(),
      description: String(description || '').trim(),
      broadcasterName: String(broadcasterName || req.user!.displayName).trim(),
      startTime: String(startTime),
      durationMinutes: Number(durationMinutes) || 60,
      category: String(category || 'Community').trim(),
      imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : undefined,
      status: status === 'completed' || status === 'live' ? status : 'upcoming',
      createdAt: now,
      updatedAt: now,
    };

    await saveProgramme(record);
    res.status(201).json({ programme: record });
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole(['admin', 'broadcaster']),
  async (req: AuthenticatedRequest, res) => {
    if (!isSupabaseConfigured()) {
      res.status(503).json({ error: 'Supabase is not configured' });
      return;
    }
    const now = new Date().toISOString();
    const record: Partial<ProgrammeRecord> & { id: string } = {
      ...req.body,
      id: String(req.params.id),
      updatedAt: now,
    };
    await saveProgramme(record as ProgrammeRecord);
    res.json({ programme: record });
  }
);

router.delete('/:id', requireAuth, requireRole(['admin']), async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured' });
    return;
  }
  await deleteProgramme(String(req.params.id));
  res.json({ deleted: true, id: String(req.params.id) });
});

export default router;

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';
import { requireAuth, requireRole } from '../middleware/auth';
import { deleteBroadcaster, listBroadcasters, saveBroadcaster } from '../services/store';
import { BroadcasterRecord } from '../types';

const router = Router();

router.get('/', requireAuth, requireRole(['admin']), async (_req, res) => {
  try {
    const broadcasters = await listBroadcasters();
    res.json({ broadcasters });
  } catch {
    res.status(500).json({ error: 'Failed to load broadcasters' });
  }
});

router.post('/', requireAuth, requireRole(['admin']), async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured' });
    return;
  }
  const { name, email, bio, approved } = req.body || {};
  if (!name || !email) {
    res.status(400).json({ error: 'Broadcaster name and email are required' });
    return;
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const now = new Date().toISOString();
  const record: BroadcasterRecord = {
    id: uuidv4(),
    uid: '',
    name: String(name).trim(),
    email: normalizedEmail,
    bio: typeof bio === 'string' ? bio.trim() : '',
    approved: approved !== false,
    active: true,
    totalBroadcasts: 0,
    createdAt: now,
    updatedAt: now,
  };

  await saveBroadcaster(record);

  const supabase = getSupabaseAdmin();
  await supabase
    .from('users')
    .update({
      role: record.approved ? 'broadcaster' : 'listener',
      updated_at: now,
    })
    .eq('email', normalizedEmail)
    .neq('role', 'admin');

  res.status(201).json({ broadcaster: record });
});

router.patch('/:id', requireAuth, requireRole(['admin']), async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured' });
    return;
  }
  await saveBroadcaster({
    ...req.body,
    id: String(req.params.id),
    updatedAt: new Date().toISOString(),
  } as BroadcasterRecord);
  res.json({ updated: true, id: String(req.params.id) });
});

router.delete('/:id', requireAuth, requireRole(['admin']), async (req, res) => {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured' });
    return;
  }
  await deleteBroadcaster(String(req.params.id));
  res.json({ deleted: true, id: String(req.params.id) });
});

export default router;

import { NextFunction, Request, Response } from 'express';
import { env, isSupabaseConfigured } from '../config/env';
import { getSupabaseAdmin } from '../config/supabase';
import { UserProfile, UserRole } from '../types';

export interface AuthenticatedRequest extends Request {
  user?: UserProfile;
}

async function resolveUserProfile(uid: string, email: string, name: string): Promise<UserProfile> {
  const supabase = getSupabaseAdmin();
  const normalizedEmail = email.toLowerCase();

  const { data: existing } = await supabase
    .from('users')
    .select('*')
    .eq('uid', uid)
    .maybeSingle();

  if (existing) {
    return {
      uid: existing.uid,
      email: existing.email,
      displayName: existing.display_name,
      role: existing.role as UserRole,
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
    };
  }

  let role: UserRole = 'listener';

  if (env.bootstrapAdminEmail && normalizedEmail === env.bootstrapAdminEmail) {
    const { data: admins } = await supabase
      .from('users')
      .select('uid')
      .eq('role', 'admin')
      .limit(1);
    if (!admins || admins.length === 0) {
      role = 'admin';
    }
  } else {
    const { data: broadcaster } = await supabase
      .from('broadcasters')
      .select('id')
      .eq('email', normalizedEmail)
      .eq('approved', true)
      .limit(1)
      .maybeSingle();
    if (broadcaster) {
      role = 'broadcaster';
    }
  }

  const now = new Date().toISOString();
  const displayName = name || normalizedEmail.split('@')[0] || 'DC Live User';

  await supabase.from('users').insert({
    uid,
    email: normalizedEmail,
    display_name: displayName,
    role,
    created_at: now,
    updated_at: now,
  });

  return {
    uid,
    email: normalizedEmail,
    displayName,
    role,
    createdAt: now,
    updatedAt: now,
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isSupabaseConfigured()) {
    res.status(503).json({
      error: 'Authentication is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the backend.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization Bearer token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired Supabase session token' });
      return;
    }

    const displayName =
      (data.user.user_metadata?.full_name as string) ||
      (data.user.user_metadata?.name as string) ||
      data.user.email ||
      'User';

    req.user = await resolveUserProfile(data.user.id, data.user.email || '', displayName);
    next();
  } catch (err) {
    res.status(401).json({
      error: 'Authentication verification failed',
      details: err instanceof Error ? err.message : undefined,
    });
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}`,
      });
      return;
    }
    next();
  };
}

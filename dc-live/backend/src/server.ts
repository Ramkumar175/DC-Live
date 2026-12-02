import http from 'http';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env, isSupabaseConfigured } from './config/env';
import { getSupabaseAdmin } from './config/supabase';
import { initWebSocketServer } from './ws/signaling';
import { AuthenticatedRequest, requireAuth } from './middleware/auth';
import healthRouter from './routes/health';
import broadcastsRouter from './routes/broadcasts';
import programmesRouter from './routes/programmes';
import announcementsRouter from './routes/announcements';
import settingsRouter from './routes/settings';
import broadcastersRouter from './routes/broadcasters';
import analyticsRouter from './routes/analytics';
import listenersRouter from './routes/listeners';

const app = express();

app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        env.corsOrigins.includes(origin) ||
        env.corsOrigins.includes('*') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Current authenticated user profile
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

// One-click demo login for local/dev testing (creates confirmed Supabase user & admin profile)
app.post('/api/auth/demo-login', async (_req, res) => {
  if (env.nodeEnv === 'production' && process.env.ALLOW_DEMO_LOGIN !== 'true') {
    res.status(403).json({ error: 'Demo login is disabled in production.' });
    return;
  }
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Supabase is not configured on the backend.' });
    return;
  }

  const demoEmail = env.bootstrapAdminEmail || 'ramkumar26.cse@gmail.com';
  const demoPassword = process.env.DEMO_LOGIN_PASSWORD || 'DCLiveDemo#2026!';

  try {
    const supabase = getSupabaseAdmin();
    const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    let authUser = listData?.users?.find(
      (u) => (u.email || '').toLowerCase() === demoEmail.toLowerCase()
    );

    if (!authUser) {
      const { data: created, error: createErr } = await supabase.auth.admin.createUser({
        email: demoEmail,
        password: demoPassword,
        email_confirm: true,
        user_metadata: { full_name: 'DC Live' },
      });
      if (createErr || !created.user) {
        res.status(500).json({ error: createErr?.message || 'Failed to create demo user' });
        return;
      }
      authUser = created.user;
    } else {
      await supabase.auth.admin.updateUserById(authUser.id, {
        password: demoPassword,
        email_confirm: true,
      });
    }

    const now = new Date().toISOString();
    await supabase.from('users').upsert({
      uid: authUser.id,
      email: demoEmail.toLowerCase(),
      display_name: 'DC Live',
      role: 'admin',
      created_at: now,
      updated_at: now,
    });

    res.json({ email: demoEmail, password: demoPassword });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Demo login failed',
    });
  }
});

app.use('/api/health', healthRouter);
app.use('/api/broadcasts', broadcastsRouter);
app.use('/api/programmes', programmesRouter);
app.use('/api/announcements', announcementsRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/broadcasters', broadcastersRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/listeners', listenersRouter);

// Serve built frontend in production when bundled together (e.g. Cloud Run)
const publicDir = path.resolve(__dirname, '../public');
if (fs.existsSync(publicDir)) {
  app.get('/downloads/:filename', (req, res) => {
    const safeName = path.basename(String(req.params.filename));
    const filePath = path.join(publicDir, 'downloads', safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'APK file not uploaded yet.' });
      return;
    }
    if (safeName.endsWith('.apk')) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    }
    res.download(filePath, safeName);
  });

  app.use(express.static(publicDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws') || req.path.startsWith('/downloads')) {
      return next();
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

const server = http.createServer(app);
initWebSocketServer(server);

server.listen(env.port, () => {
  console.log(`[DC LIVE] Server listening on http://localhost:${env.port}`);
});

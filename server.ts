import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { initDatabase } from './server/db.ts';
import { createAuthRouter } from './server/routes/auth.ts';
import { createPortalRouter } from './server/routes/portal.ts';
import { createAdminRouter } from './server/routes/admin.ts';
import { createAiRouter, getGeminiClient } from './server/routes/ai.ts';
import { createIntelligenceRouter } from './server/routes/intelligence.ts';
import { createRecruiterRouter } from './server/routes/recruiter.ts';
import { createLiveJobsRouter, getLiveJobsConfigSummary } from './server/routes/liveJobs.ts';
import { applySecurityHeaders, createRateLimiter } from './server/security.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  await initDatabase();

  const app = express();
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(applySecurityHeaders);
  app.use(express.json({ limit: '10mb' }));

  // Lightweight structured logging for /api errors and slow calls
  app.use('/api', (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - start;
      if (res.statusCode >= 500 || ms > 5000) {
        console.warn(
          JSON.stringify({
            level: res.statusCode >= 500 ? 'error' : 'warn',
            method: req.method,
            path: req.originalUrl.split('?')[0],
            status: res.statusCode,
            durationMs: ms,
          })
        );
      }
    });
    next();
  });

  // Same-origin / explicit origin support with credentials (no wildcard with credentials)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  const authLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 60,
    message: 'Too many authentication attempts. Please wait a minute and retry.',
  });
  const aiLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 30,
    message: 'AI request rate limit reached. Please wait a moment before sending another prompt.',
  });
  const liveJobsLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 45,
    message: 'Too many live job feed requests. Please wait a few seconds and retry.',
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'CareerOrbit AI Portal',
      database: 'sqlite',
      aiConfigured: Boolean(getGeminiClient()),
      liveJobs: getLiveJobsConfigSummary(),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authLimiter, createAuthRouter());
  app.use('/api/ai', aiLimiter, createAiRouter());
  app.use('/api/live-jobs', liveJobsLimiter, createLiveJobsRouter());
  app.use('/api/recruiter', createRecruiterRouter());
  app.use('/api/admin', createAdminRouter());
  app.use('/api', createPortalRouter());
  app.use('/api', createIntelligenceRouter());

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api')) {
      console.error('[API Error]', req.method, req.path, err instanceof Error ? err.message : err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Internal server error. Please try again.' });
      }
      return;
    }
    next(err);
  });

  if (!isProd && fs.existsSync(path.join(__dirname, 'vite.config.ts'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
    }
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      const distIndex = path.join(distPath, 'index.html');
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.sendFile(path.join(__dirname, 'index.html'));
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerOrbit AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CareerOrbit AI server:', err);
  process.exit(1);
});

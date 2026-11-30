import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';

import authRoutes from './routes/auth.routes.js';
import albumsRoutes from './routes/albums.routes.js';
import reviewsRoutes from './routes/reviews.routes.js';
import diaryRoutes from './routes/diary.routes.js';
import listsRoutes from './routes/lists.routes.js';
import chartsRoutes from './routes/charts.routes.js';
import usersRoutes from './routes/users.routes.js';
import submissionsRoutes from './routes/submissions.routes.js';
import metadataRoutes from './routes/metadata.routes.js';
import aiRoutes from './routes/ai.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (env.clientOrigins.includes(normalized) || env.clientOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  if (env.nodeEnv !== 'test') {
    app.use(
      '/api/auth',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 120,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
    app.use(
      '/api/ai',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 80,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'trackd-api', health: '/api/health' });
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'trackd-api' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/albums', albumsRoutes);
  app.use('/api', reviewsRoutes);
  app.use('/api/diary', diaryRoutes);
  app.use('/api/lists', listsRoutes);
  app.use('/api/charts', chartsRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/submissions', submissionsRoutes);
  app.use('/api/metadata', metadataRoutes);
  app.use('/api/ai', aiRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[api-error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

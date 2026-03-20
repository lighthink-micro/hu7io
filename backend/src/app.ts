import path from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler, notFoundHandler } from './common/middleware/errorHandler';

import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import cardsRoutes from './modules/cards/cards.routes';
import packsRoutes from './modules/packs/packs.routes';
import inventoryRoutes from './modules/inventory/inventory.routes';
import referralsRoutes from './modules/referrals/referrals.routes';
import wheelRoutes from './modules/wheel/wheel.routes';
import questsRoutes from './modules/quests/quests.routes';
import xpRoutes from './modules/xp/xp.routes';
import fantasyRoutes from './modules/fantasy/fantasy.routes';
import matchesRoutes from './modules/matches/matches.routes';
import pvpRoutes from './modules/pvp/pvp.routes';
import marketplaceRoutes from './modules/marketplace/marketplace.routes';
import achievementsRoutes from './modules/achievements/achievements.routes';
import battlepassRoutes from './modules/battlepass/battlepass.routes';
import leaderboardsRoutes from './modules/leaderboards/leaderboards.routes';
import adminRoutes from './modules/admin/admin.routes';

export function createApp(): express.Application {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('combined', { stream: { write: (msg) => logger.http(msg.trim()) } }));
  }

  const limiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, code: 'TOO_MANY_REQUESTS', message: 'Too many requests' },
  });
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { success: false, code: 'TOO_MANY_REQUESTS', message: 'Too many auth attempts' },
  });

  app.use(limiter);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', environment: env.NODE_ENV, timestamp: new Date().toISOString() });
  });

  const api = express.Router();
  api.use('/auth', authLimiter, authRoutes);
  api.use('/users', usersRoutes);
  api.use('/cards', cardsRoutes);
  api.use('/packs', packsRoutes);
  api.use('/inventory', inventoryRoutes);
  api.use('/referrals', referralsRoutes);
  api.use('/wheel', wheelRoutes);
  api.use('/quests', questsRoutes);
  api.use('/progression', xpRoutes);
  api.use('/fantasy', fantasyRoutes);
  api.use('/matches', matchesRoutes);
  api.use('/pvp', pvpRoutes);
  api.use('/marketplace', marketplaceRoutes);
  api.use('/achievements', achievementsRoutes);
  api.use('/battlepass', battlepassRoutes);
  api.use('/leaderboards', leaderboardsRoutes);
  api.use('/admin', adminRoutes);

  app.use('/api/v1', api);

  // ─── Serve frontend ───────────────────────────────────────────────
  const frontendPath = path.join(__dirname, '../../frontend');
  app.use(express.static(frontendPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
// This is appended at module level - see the patch below

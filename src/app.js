import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { logger } from './utils/logger.js';
import { ApiError } from './utils/apiError.js';

import routes from './routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

const app = express();
app.set('trust proxy', 1);                 // correct client IP behind Nginx / load balancer
app.use(helmet());                          // security headers
app.use(cors({ origin: env.CORS_ORIGINS.split(','), credentials: true }));
app.use(express.json({
  limit: '100kb',
  // keep the raw bytes for webhook signature verification (Phase 7)
  verify: (req, _res, buf) => { if (req.originalUrl.startsWith('/api/v1/webhooks')) req.rawBody = buf; },
}));
app.use(cookieParser());
app.use(pinoHttp({ logger }));


app.get('/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', db: 'up' }); }
  catch { res.status(503).json({ status: 'degraded', db: 'down' }); }
});

app.use('/api/v1', routes);
app.use((req, _res, next) => next(ApiError.notFound('ROUTE_NOT_FOUND', `No route ${req.method} ${req.path}`)));
app.use(errorHandler);

export default app;
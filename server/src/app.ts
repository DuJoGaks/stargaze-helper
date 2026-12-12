import express from 'express';
import { pool } from './db/pool.js';
import { errorHandler, wrap } from './lib/http.js';
import { cellsRouter } from './routes/cells.js';
import { recommendRouter } from './routes/recommend.js';
import { reportsRouter } from './routes/reports.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 'loopback');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', wrap(async (_req, res) => {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({ ok: true, db: (rows as { ok: number }[])[0]?.ok === 1 });
  }));

  app.use('/api', cellsRouter);
  app.use('/api', recommendRouter);
  app.use('/api', reportsRouter);

  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: '없는 API' } }));
  app.use(errorHandler);
  return app;
}

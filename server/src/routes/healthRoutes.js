import { Router } from 'express';
import { isDatabaseReady } from '../config/database.js';

const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

router.get('/ready', (_req, res) => {
  const dbReady = isDatabaseReady();
  const statusCode = dbReady ? 200 : 503;

  res.status(statusCode).json({
    status: dbReady ? 'ready' : 'unavailable',
    checks: {
      app: 'ok',
      database: dbReady ? 'connected' : 'disconnected',
    },
  });
});

export default router;

import express from 'express';
import cors from 'cors';
import { AppError, errorHandler } from './lib/errors.js';
import ordersRouter from './routes/orders.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok' } });
  });

    app.use('/api/orders', ordersRouter);

  // Route bisnis akan dipasang di sini (/api/orders, /api/games, /api/products, /api/options, /api/dashboard)

  app.use((req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} tidak ditemukan`));
  });

  app.use(errorHandler);
  return app;
}
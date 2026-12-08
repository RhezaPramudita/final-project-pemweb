import express from 'express';
import cors from 'cors';
import { AppError, errorHandler } from './lib/errors.js';
import ordersRouter from './routes/orders.js';
import optionsRouter from './routes/options.js';
import gamesRouter from './routes/games.js';
import productsRouter from './routes/products.js';
import dashboardRouter from './routes/dashboard.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  app.use('/api/orders', ordersRouter);
  app.use('/api/options', optionsRouter);
  app.use('/api/games', gamesRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/dashboard', dashboardRouter);

  app.use((req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} tidak ditemukan`));
  });

  app.use(errorHandler);
  return app;
}
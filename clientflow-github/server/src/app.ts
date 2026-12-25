import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import categoriesRoutes from './routes/categories.js';
import clientsRoutes from './routes/clients.js';
import enquiriesRoutes from './routes/enquiries.js';
import followUpsRoutes from './routes/followups.js';
import projectsRoutes from './routes/projects.js';
import documentsRoutes from './routes/documents.js';
import reportsRoutes from './routes/reports.js';
import searchRoutes from './routes/search.js';
import usersRoutes from './routes/users.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (
          config.allowedOrigins.includes('*') ||
          config.allowedOrigins.includes(origin) ||
          (!config.isProd && origin.startsWith('http://localhost:'))
        ) {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'clientflow-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/clients', clientsRoutes);
  app.use('/api/enquiries', enquiriesRoutes);
  app.use('/api/followups', followUpsRoutes);
  app.use('/api/projects', projectsRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/search', searchRoutes);
  app.use('/api/users', usersRoutes);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  app.use(errorHandler);
  return app;
}

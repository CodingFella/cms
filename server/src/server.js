// src/server.js

import express from 'express';
import cookieParser from 'cookie-parser';

import authRoutes from './api/auth.js';
import editorRoutes from './api/editor.js';
import typeRoutes from './api/types.js';
import createPreviewRouter from './api/preview.js';
import createPublicRouter from './api/public.js';

import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from './middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export function createApp(siteConfig) {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

  // Mount routes
  app.use('/assets', express.static(path.join(PROJECT_ROOT, 'assets')));
  app.use('/auth', authRoutes);
  app.use('/editor/types', requireAuth, typeRoutes);
  app.use('/editor', requireAuth, editorRoutes);
  app.use('/preview', requireAuth, createPreviewRouter(siteConfig));

  app.use('/', createPublicRouter(siteConfig)); // last — catch-all

  // Error handling middleware (catch-all)
  app.use((err, req, res, next) => {
    console.error('Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

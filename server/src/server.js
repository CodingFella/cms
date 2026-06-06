// src/server.js

import express from 'express';
import editorRoutes from './api/editor.js';
import createPreviewRouter from './api/preview.js';
import createPublicRouter from './api/public.js';

import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export function createApp(siteConfig) {
  const app = express();

  app.use(express.json());

  // Mount routes
  app.use('/assets', express.static(path.join(PROJECT_ROOT, 'assets')));
  app.use('/editor', editorRoutes);
  app.use('/preview', createPreviewRouter(siteConfig));

  app.use('/', createPublicRouter(siteConfig)); // last — catch-all

  // Error handling middleware (catch-all)
  app.use((err, req, res, next) => {
    console.error('Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

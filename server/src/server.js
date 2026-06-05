// src/server.js

import express from 'express';
import editorRoutes from './api/editor.js';
import createPreviewRouter from './api/preview.js';

export function createApp(siteConfig) {
  const app = express();

  app.use(express.json());

  // Mount routes
  app.use('/editor', editorRoutes);
  app.use('/preview', createPreviewRouter(siteConfig));

  // Error handling middleware (catch-all)
  app.use((err, req, res, next) => {
    console.error('Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
// src/server.js

import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';

import authRoutes from './api/auth.js';
import editorRoutes from './api/editor.js';
import mediaRoutes from './api/media.js';
import newsRoutes from './api/news.js';
import termRoutes from './api/terms.js';
import typeRoutes from './api/types.js';
import createPreviewRouter from './api/preview.js';
import createPublicRouter from './api/public.js';

import path from 'path';
import { fileURLToPath } from 'url';
import { requireAuth } from './middleware/auth.js';
import { getTypesDir } from './types/loader.js';
import { getType } from './types/registry.js';
import { getMediaDir } from './media/storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

export function createApp(siteConfig) {
  const app = express();
  app.locals.siteConfig = siteConfig;

  app.use(compression()); // before the routes, so that it covers all of them
  app.use(express.json());
  app.use(cookieParser());

  // Mount routes
  // The preview of a content type runs in a frame that counts as another site, so
  // that its scripts can't reach the editor. Fonts and scripts need this to load there.
  app.use('/assets', (req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*');
    next();
  });
  // A type's client script. Its other files stay private.
  app.get('/assets/components/:name.js', (req, res, next) => {
    const type = getType(req.params.name);
    if (!type?.hasComponent) return next();
    res.sendFile(`${type.name}/component.js`, { root: getTypesDir() });
  });
  // An address with a version changes with the file (see styles.js), so browsers may
  // keep that too.
  app.use(
    '/assets',
    express.static(path.join(PROJECT_ROOT, 'assets'), {
      setHeaders: (res) => {
        if (res.req.query.v) res.set('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  // Image files never change once written, so browsers may keep them.
  app.use(
    '/uploads',
    express.static(getMediaDir(), {
      immutable: true,
      maxAge: '1y',
      index: false,
      redirect: false,
      setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
    }),
  );
  app.use('/auth', authRoutes);
  app.use('/editor/types', requireAuth, typeRoutes);
  app.use('/editor/terms', requireAuth, termRoutes);
  app.use('/editor/media', requireAuth, mediaRoutes);
  app.use('/editor/news', requireAuth, newsRoutes);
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

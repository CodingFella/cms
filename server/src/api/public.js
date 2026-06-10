// api/public.js
// routes for visitors to access rendered pages

import { Router } from 'express';
import { getEntry, getEntryByPath, listEntries } from '../models/entries.js';
import { renderPage } from '../pipeline/page.js';

export default function createPublicRouter(siteConfig) {
  const router = Router();

  // GET /api/pages — list all approved pages as JSON:
  router.get('/api/pages', (req, res) => {
    const pages = listEntries('page', { status: 'approved' });
    res.json({ data: pages });
  });

  // GET /api/pages/* — get one page by path as JSON:
  router.get('/api/pages/*path', (req, res) => {
    const path = '/' + req.params.path.join('/');
    const page = getEntryByPath(path);
    if (!page) return res.status(404).json({ error: 'Not found' });
    res.json({ data: page });
  });

  // GET /* — returns rendered HTML (for visitors in a browser), catch-all
  router.get('/*path', (req, res) => {
    const path = '/' + req.params.path.join('/');
    const page = getEntryByPath(path);
    if (!page) return res.status(404).send('Page not found');

    const html = renderPage(page, siteConfig, 'live');
    res.type('html').send(html);
  });

  return router;
}

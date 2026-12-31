// api/public.js
// routes for visitors to access rendered pages

import { Router } from 'express';
import { getEntryByPath, listEntries } from '../models/entries.js';
import { hasOwnPage, withoutPrivate } from '../models/records.js';
import { renderPage } from '../pipeline/page.js';

export default function createPublicRouter(siteConfig) {
  const router = Router();

  // GET /api/pages — list all approved pages as JSON:
  router.get('/api/pages', (req, res) => {
    const pages = listEntries('page', { published: true });
    res.json({ data: pages.filter(hasOwnPage).map(withoutPrivate) });
  });

  // GET /api/pages/* — get one page by path as JSON:
  router.get('/api/pages/*path', (req, res) => {
    const path = '/' + req.params.path.join('/');
    const page = getEntryByPath(path);
    if (!page) return res.status(404).json({ error: 'Not found' });
    res.json({ data: withoutPrivate(page) });
  });

  function sendPage(path, req, res) {
    const page = getEntryByPath(path);
    if (!page) return res.status(404).send('Page not found');

    const html = renderPage(page, siteConfig, 'live', undefined, req.query);
    res.type('html').send(html);
  }

  // GET / — the site root renders the page slugged "home" (CMS convention)
  router.get('/', (req, res) => sendPage('/home', req, res));

  // GET /* — returns rendered HTML (for visitors in a browser), catch-all
  router.get('/*path', (req, res) =>
    sendPage('/' + req.params.path.join('/'), req, res),
  );

  return router;
}

// src/api/preview.js
// Preview routes (authenticated). Render draft content for editors.

import { Router } from 'express';
import { getEntry } from '../models/entries.js';
import { runDriver } from '../pipeline/driver.js';
import { renderBlock, wrapPreview } from '../pipeline/renderer.js';
import { renderPage } from '../pipeline/page.js';
import { buildContext } from '../pipeline/context.js';
import { getTypeById } from '../types/registry.js';

export default function createPreviewRouter(siteConfig) {
  const router = Router();

  // GET /preview/page/:id — full page in DRAFT mode (ADR 001)
  // Must be registered BEFORE /:contentType/:id so "page" isn't captured
  // as a contentType.
  router.get('/page/:id', (req, res) => {
    const page = getEntry(req.params.id);

    if (!page || page.entry_type !== 'page') {
      return res.status(404).json({ error: `Page not found: ${req.params.id}` });
    }

    // Preview mode → renders draft fields throughout the composition
    const html = renderPage(page, siteConfig, 'preview');

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  });

  // GET /preview/:contentType/:id — single block fragment in a shell
  router.get('/:contentType/:id', (req, res) => {
    const entry = getEntry(req.params.id);

    if (!entry) {
      return res.status(404).json({ error: `Entry not found: ${req.params.id}` });
    }

    // Resolve the real type from the entry, not the URL label
    const type = getTypeById(entry.content_type_id);

    const context = buildContext(entry, siteConfig, 'preview');
    const enriched = runDriver(type.name, entry, context);
    const fragment = renderBlock(type.name, enriched, context);
    const html = wrapPreview(entry, enriched, fragment, siteConfig);

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  });

  return router;
}
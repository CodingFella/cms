// src/api/preview.js
// Render 1 block as an HTML page for previewing (DEV only)

import { Router } from 'express';
import { getEntry } from '../models/entries.js';
import { runDriver } from '../pipeline/driver.js';
import { renderBlock, wrapPreview } from '../pipeline/renderer.js';
import { buildContext } from '../pipeline/context.js';

export default function createPreviewRouter(siteConfig) {
  const router = Router();

  // GET /preview/:contentType/:id
  router.get('/:contentType/:id', (req, res) => {
    const entry = getEntry(req.params.id);

    if (!entry) {
      return res
        .status(404)
        .json({ error: `Entry not found: ${req.params.id}` });
    }

    const context = buildContext(entry, siteConfig);

    const enriched = runDriver(req.params.contentType, entry, siteConfig);

    // render the enriched data through the Handlebars template
    const fragment = renderBlock(req.params.contentType, enriched, context);

    // Wrap in a minimal HTML shell for browser viewing
    const html = wrapPreview(entry, enriched, fragment, siteConfig);

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  });

  return router;
}

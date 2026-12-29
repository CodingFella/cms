// src/api/preview.js
// Preview routes (authenticated). Render draft content for editors.

import { Router } from 'express';
import { getEntry } from '../models/entries.js';
import { keepKnownTerms } from '../models/terms.js';
import { runDriver } from '../pipeline/driver.js';
import { renderBlock, wrapPreview } from '../pipeline/renderer.js';
import { renderPage } from '../pipeline/page.js';
import { linkToPreviews } from '../pipeline/previewLinks.js';
import { buildContext } from '../pipeline/context.js';
import { getType, getTypeById } from '../types/registry.js';
import { sanitizeFields } from '../sanitize.js';

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isRows = (rows) =>
  Array.isArray(rows) &&
  rows.every((row) => Array.isArray(row?.row) && row.row.every(isObject));

/**
 * Turn unsaved blocks from the editor into entries the pipeline can render.
 * Sanitizes them as a save would, since templates output richText unescaped.
 * @param {Object} drafts - { [blockId]: { type, fields } }; a block that isn't
 *   saved yet has a made-up id, and needs `type`
 * @returns {Map<string, import('../models/entries.js').Entry>}
 */
function draftEntries(drafts) {
  const entries = new Map();
  for (const [id, draft] of Object.entries(drafts)) {
    if (!isObject(draft?.fields)) continue;
    const saved = getEntry(id);
    const type = saved ? getTypeById(saved.content_type_id) : getType(draft.type);
    if (!type) continue;
    entries.set(id, {
      ...(saved || { id, slug: null, status: 'pending', entry_type: type.schema.entryType }),
      content_type_id: type.id,
      fields: sanitizeFields(type.schema, draft.fields),
    });
  }
  return entries;
}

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
    const html = linkToPreviews(renderPage(page, siteConfig, 'preview', undefined, req.query));

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  });

  // POST /preview/page/:id - the same page with the editor's unsaved changes
  // on top. Stores nothing. Body: { body?: rows, sidebar?: rows,
  // fields?: the unsaved ones of a story or person, drafts?: see draftEntries }
  router.post('/page/:id', (req, res) => {
    const page = getEntry(req.params.id);

    if (!page || page.entry_type !== 'page') {
      return res.status(404).json({ error: `Page not found: ${req.params.id}` });
    }

    const {
      body = page.fields.body || [],
      sidebar = page.fields.sidebar || [],
      fields = {},
      drafts = {},
    } = req.body || {};
    if (!isRows(body) || !isRows(sidebar) || !isObject(fields) || !isObject(drafts)) {
      return res.status(400).json({ error: 'Invalid preview data' });
    }

    const { schema } = getTypeById(page.content_type_id);
    const unsaved = keepKnownTerms(schema, sanitizeFields(schema, fields));
    const html = renderPage(
      { ...page, fields: { ...page.fields, ...unsaved, body, sidebar } },
      siteConfig,
      'preview',
      draftEntries(drafts),
    );
    res.json({ data: { html } });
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
    const html = linkToPreviews(wrapPreview(entry, enriched, fragment, siteConfig));

    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  });

  return router;
}
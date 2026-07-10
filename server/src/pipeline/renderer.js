// src/pipeline/renderer.js
// Render a block's enriched data into an HTML fragment.

import Handlebars from 'handlebars';
import { getType } from '../types/registry.js';

/**
 * Render a block entry into an HTML fragment.
 * @param {string} contentType - Content type name (e.g., "hero")
 * @param {object} enrichedData - Output from runDriver()
 * @param {import('./context.js').Context} context - additional info for Handlebars/driverr to use
 * @returns {string} HTML fragment
 */
// renderer.js
export function renderBlock(contentType, enrichedData, context) {
  const type = getType(contentType);
  return type.template({ ...enrichedData, _context: context });
}

// TODO: Page composition
/**
 * Wrap a block fragment in a minimal HTML shell for dev preview.
 * This is scaffolding — pages and layouts replace it in Phase 2.
 * @param {string} title - Display title for the browser tab
 * @param {string} fragmentHtml - Output from renderBlock()
 * @param {object} siteConfig - Parsed site.config.json
 * @returns {string} Full HTML document
 */
export function wrapPreview(entry, enriched, fragmentHtml, siteConfig) {
  const esc = Handlebars.escapeExpression;
  const title = esc(
    enriched.headline?.text || enriched.headline || enriched.title || entry.id,
  );

  return `<!DOCTYPE html>
<html>
<head>
  <title>[Preview] ${title} — ${siteConfig.site.name}</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; padding: 20px; }
    .preview-banner { background: #fffbe6; padding: 8px 12px; font-size: 12px; border-bottom: 1px solid #e6d96c; margin-bottom: 20px; }
    .preview-rendered { border: 2px dashed #ccc; padding: 20px; margin-bottom: 30px; }
    .debug-panel { background: #f5f5f5; border: 1px solid #ddd; padding: 16px; font-size: 13px; }
    .debug-panel h3 { margin-top: 0; font-size: 14px; }
    .debug-panel pre { background: #1e1e1e; color: #d4d4d4; padding: 12px; overflow-x: auto; border-radius: 4px; }
    .debug-grid { display: grid; grid-template-columns: 120px 1fr; gap: 4px 12px; margin-bottom: 12px; }
    .debug-label { font-weight: 600; color: #666; }
  </style>
</head>
<body>
  <p class="preview-banner">
    Block preview — not a page. Page composition comes in Phase 2.
  </p>

  <div class="preview-rendered">
    ${fragmentHtml}
  </div>

  <div class="debug-panel">
    <h3>Entry</h3>
    <div class="debug-grid">
      <span class="debug-label">ID</span><span>${entry.id}</span>
      <span class="debug-label">Type</span><span>${entry.content_type_id}</span>
      <span class="debug-label">Entry type</span><span>${entry.entry_type}</span>
      <span class="debug-label">Status</span><span>${entry.status}</span>
      <span class="debug-label">Slug</span><span>${entry.slug ?? 'NULL'}</span>
      <span class="debug-label">Created</span><span>${entry.created_at}</span>
      <span class="debug-label">Updated</span><span>${entry.updated_at}</span>
    </div>

    <h3>Fields (raw from DB)</h3>
    <pre>${esc(JSON.stringify(entry.fields, null, 2))}</pre>

    <h3>Enriched (after driver)</h3>
    <pre>${esc(JSON.stringify(enriched, null, 2))}</pre>
  </div>
</body>
</html>`;
}

// src/pipeline/page.js

import Handlebars from 'handlebars';
import { resolveLayout } from '../models/pages.js';
import { renderCompositionGrid } from './composition.js';
import { buildContext } from './context.js';
import { getTypeById } from '../types/registry.js';
import { runDriver } from './driver.js';

/**
 * @param {import("../models/entries").Entry} pageEntry
 * @param {object} siteConfig
 * @param {string} mode - 'live' | 'preview'
 * @param {Map<string, import("../models/entries").Entry>} [drafts] - Unsaved
 *   blocks by id, rendered in place of the stored ones. Preview only; their
 *   fields must already be sanitized.
 * @returns {string} Full HTML document
 */
export function renderPage(pageEntry, siteConfig, mode, drafts) {
  const context = { ...buildContext(pageEntry, siteConfig, mode), drafts };
  const layout = resolveLayout(pageEntry, mode);
  // The id is the target for a layout's "skip to content" link.
  const bodyHtml = `<main id="content">${renderCompositionGrid(pageEntry.fields.body || [], context)}</main>`;

  if (!layout) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${Handlebars.escapeExpression(pageEntry.fields.title)}</title>
  <link rel="stylesheet" href="/assets/css/main.css">
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
  }

  // Find slotPosition (where the body is): per-layout field first, then schema.
  const layoutType = getTypeById(layout.content_type_id);
  const slotPosition =
    layout.fields.slotPosition ??
    layoutType.schema.fields.composition?.slotPosition ??
    1;

  // Split layout composition around the slot
  const layoutComposition = layout.fields.composition || [];
  const beforeSlot = layoutComposition.slice(0, slotPosition);
  const afterSlot = layoutComposition.slice(slotPosition);

  // Render layout blocks before and after the slot
  const beforeHtml = renderCompositionGrid(beforeSlot, context);
  const afterHtml = renderCompositionGrid(afterSlot, context);

  // Assemble: before-slot blocks + page body + after-slot blocks
  const assembledHtml = beforeHtml + bodyHtml + afterHtml;

  // Run the layout through its driver
  const layoutContext = buildContext(layout, siteConfig, mode);
  const enrichedLayout = runDriver(layoutType.name, layout, layoutContext);

  // Render through the layout's template
  const html = layoutType.template(
    {
      ...enrichedLayout,
      body: assembledHtml,
      componentScripts: '',
      _context: layoutContext,
    },
    {
      data: {
        page: {
          title: pageEntry.fields.title,
          slug: pageEntry.slug,
          path: pageEntry.path,
          locale: context.locale,
        },
        site: siteConfig,
      },
    },
  );

  return html;
}

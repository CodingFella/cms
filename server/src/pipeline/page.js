// src/pipeline/page.js

import Handlebars from 'handlebars';
import { getEntry } from '../models/entries.js';
import { pagesAbove, resolveLayout } from '../models/pages.js';
import { renderCompositionGrid } from './composition.js';
import { renderSectionMenu } from './sectionMenu.js';
import { buildContext } from './context.js';
import { getTypeById } from '../types/registry.js';
import { runDriver } from './driver.js';

const esc = Handlebars.escapeExpression;

/** One script tag per type, however many of its blocks the page has. */
const renderScripts = (components) =>
  [...components]
    .map((name) => `<script type="module" src="/assets/components/${esc(name)}.js"></script>`)
    .join('\n');

/** Home > pages above > this page. */
function renderBreadcrumbs(page, above) {
  const links = [{ path: '/', title: 'Home' }];
  for (const { path, slug, fields } of above.toReversed()) {
    if (slug !== 'home') links.push({ path, title: fields.title });
  }
  const items = links.map(({ path, title }) => `<li><a href="${esc(path)}">${esc(title)}</a></li>`);
  items.push(`<li aria-current="page">${esc(page.fields.title)}</li>`);
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items.join('')}</ol></nav>`;
}

/**
 * Render a page's body, with its sidebar in a column beside it.
 *
 * The side column starts with the section's menu, if the page is in a section.
 * Below it, pages without a sidebar of their own (`hasSidebar`) show the one of
 * the nearest page above them, so a section shares its sidebar. One that is on
 * but empty shows nothing. A page with a side column is part of a section, so it
 * also gets breadcrumbs.
 *
 * Blocks whose type has `placement: "banner"` stay full width at the top, if
 * they are the first thing on the page.
 */
function renderBody(page, context) {
  const isBanner = (row) => {
    const { blockId } = row.row[0] || {};
    const block = context.drafts?.get(blockId) ?? (blockId && getEntry(blockId));
    return !!block && getTypeById(block.content_type_id)?.schema.placement === 'banner';
  };

  const content = page.fields.body || [];
  const above = pagesAbove(page, context.mode);
  const owner = [page, ...above].find((entry) => entry.fields.hasSidebar);
  const side =
    renderSectionMenu(page, above, context.mode) +
    renderCompositionGrid(owner?.fields.sidebar || [], context);
  if (!side.trim()) return renderCompositionGrid(content, context);

  const first = content.findIndex((row) => !isBanner(row));
  const banners = first === -1 ? content.length : first;
  return [
    renderCompositionGrid(content.slice(0, banners), context),
    renderBreadcrumbs(page, above),
    '<div class="page-columns"><div class="page-content">',
    renderCompositionGrid(content.slice(banners), context),
    `</div><aside class="page-side">${side}</aside></div>`,
  ].join('');
}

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
  const context = {
    ...buildContext(pageEntry, siteConfig, mode),
    drafts,
    components: new Set(),
  };
  const layout = resolveLayout(pageEntry, mode);
  // The id is the target for a layout's "skip to content" link.
  const bodyHtml = `<main id="content">${renderBody(pageEntry, context)}</main>`;

  if (!layout) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(pageEntry.fields.title)}</title>
  <link rel="stylesheet" href="/assets/css/main.css">
</head>
<body>
  ${bodyHtml}
  ${renderScripts(context.components)}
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
      componentScripts: renderScripts(context.components),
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

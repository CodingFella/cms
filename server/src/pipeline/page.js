// src/pipeline/page.js

import Handlebars from 'handlebars';
import { getEntry } from '../models/entries.js';
import { getMedia } from '../models/media.js';
import { pagesAbove, resolveLayout } from '../models/pages.js';
import { renderCompositionGrid } from './composition.js';
import { renderSectionMenu } from './sectionMenu.js';
import { buildDepartment } from './department.js';
import { hasBreadcrumbs, resolveSidebar } from './sidebar.js';
import { buildContext } from './context.js';
import { getTypeById } from '../types/registry.js';
import { runDriver } from './driver.js';
import { stylesheetUrl } from '../styles.js';

const esc = Handlebars.escapeExpression;

/** One script tag per type, however many of its blocks the page has. */
const renderScripts = (components) =>
  [...components]
    .map((name) => `<script type="module" src="/assets/components/${esc(name)}.js"></script>`)
    .join('\n');

/** Home > pages above > this page. */
function renderBreadcrumbs(page, above) {
  const links = [{ path: '/', title: 'Home' }];
  for (const { path, fields } of above.toReversed()) {
    if (path !== '/home') links.push({ path, title: fields.title });
  }
  const items = links.map(({ path, title }) => `<li><a href="${esc(path)}">${esc(title)}</a></li>`);
  items.push(`<li aria-current="page">${esc(page.fields.title)}</li>`);
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items.join('')}</ol></nav>`;
}

/** A story or person through its own template, which prints its body. */
function renderRecord(page, context) {
  const type = getTypeById(page.content_type_id);
  return type.template({ ...runDriver(type.name, page, context), _context: context });
}

/** What search engines and shared links show of a page. */
function describePage({ fields }, { site }) {
  const image = getMedia(fields.image);
  return {
    description: fields.summary,
    image: image && new URL(image.src, site.baseUrl).href,
    noindex: !!fields.hideFromSearch,
  };
}

/**
 * Render a page's body, with its sidebar in a column beside it.
 *
 * See resolveSidebar for what is in it, and hasBreadcrumbs for when there are
 * links to the pages above.
 *
 * Blocks whose type has `placement: "banner"` stay full width at the top, if
 * they are the first thing on the page.
 *
 * A story or person has a template, which puts its fields around the body.
 */
function renderBody(page, context) {
  const isBanner = (row) => {
    const { blockId } = row.row[0] || {};
    const block = context.drafts?.get(blockId) ?? (blockId && getEntry(blockId));
    return !!block && getTypeById(block.content_type_id)?.schema.placement === 'banner';
  };

  const content = page.fields.body || [];
  const above = pagesAbove(page, context.mode);
  const { type, owners } = resolveSidebar(page, above, context.mode);
  const menu = renderSectionMenu(page, above, context.mode);
  const side = [
    type === 'menu' ? menu : '',
    ...owners.map(({ fields }) => renderCompositionGrid(fields.sidebar || [], context)),
  ].join('');
  const breadcrumbs = hasBreadcrumbs(page, owners, !!menu) ? renderBreadcrumbs(page, above) : '';
  if (!side.trim() && !breadcrumbs && !page.collection) return renderCompositionGrid(content, context);

  const first = page.collection ? 0 : content.findIndex((row) => !isBanner(row));
  const banners = first === -1 ? content.length : first;
  // "titleAbove" puts a record's title over both columns, so its template leaves it out.
  const title = getTypeById(page.content_type_id)?.schema.titleAbove
    ? `<h1 class="page-title">${esc(page.fields.title)}</h1>`
    : '';
  const top =
    title +
    renderCompositionGrid(content.slice(0, banners), context) +
    breadcrumbs;
  const main = page.collection
    ? renderRecord(page, context)
    : renderCompositionGrid(content.slice(banners), context);
  if (!side.trim()) return top + main;
  return [
    top,
    '<div class="page-columns"><div class="page-content">',
    main,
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
 * @param {Object} [query] - The query in the URL, which may ask for another page of
 *   a list: { list: block id, page }
 * @returns {string} Full HTML document
 */
export function renderPage(pageEntry, siteConfig, mode, drafts, query = {}) {
  const context = {
    ...buildContext(pageEntry, siteConfig, mode),
    drafts,
    components: new Set(),
    loadDepartment: () => buildDepartment(pageEntry, pagesAbove(pageEntry, mode), mode),
    request: {
      list: String(query.list),
      page: Math.max(1, Number.parseInt(query.page, 10) || 1),
    },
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
  <link rel="stylesheet" href="${esc(stylesheetUrl())}">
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
          ...describePage(pageEntry, siteConfig),
        },
        site: siteConfig,
      },
    },
  );

  return html;
}

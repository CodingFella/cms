// src/pipeline/page.js

import Handlebars from 'handlebars';
import { getMedia } from '../models/media.js';
import { pagesAbove, resolveLayout } from '../models/pages.js';
import { renderCompositionGrid } from './composition.js';
import { renderSectionMenu } from './sectionMenu.js';
import { buildDepartment } from './department.js';
import { placeHeadingIds } from './headingIds.js';
import {
  findSectionBanner,
  readSectionLinks,
  renderSectionBanner,
  withoutSectionBanners,
} from './sectionBanner.js';
import { hasBreadcrumbs, resolveSidebar } from './sidebar.js';
import { bannerRows, hasTitle } from './title.js';
import { buildContext } from './context.js';
import { getTypeById } from '../types/registry.js';
import { runDriver } from './driver.js';
import { stylesheetUrl } from '../styles.js';

const esc = Handlebars.escapeExpression;

/** Where the section banner goes. It is made last, because it links to what is below it. */
const BANNER_PLACE = '<!--section-banner-->';

/** One script tag per type, however many of its blocks the page has. */
const renderScripts = (components) =>
  [...components]
    .map((name) => `<script type="module" src="/assets/components/${esc(name)}.js"></script>`)
    .join('\n');

/** Home > pages above > this page. */
/** The pages above have their names from the section navigation here too. */
function renderBreadcrumbs(page, above) {
  const links = [{ path: '/', title: 'Home' }];
  for (const { path, fields } of above.toReversed()) {
    if (path !== '/home') links.push({ path, title: fields.menuLabel || fields.title });
  }
  const items = links.map(({ path, title }) => `<li><a href="${esc(path)}">${esc(title)}</a></li>`);
  items.push(`<li aria-current="page">${esc(page.fields.title)}</li>`);
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items.join('')}</ol></nav>`;
}

/**
 * The page's title as its headline. A page that hides it still has it for screen
 * readers, unless its content has a headline of its own.
 * @param {string} content - The HTML of the page's body
 * @param {boolean} inBanner - Whether its section banner has it
 */
function renderTitle(page, content, inBanner, context) {
  const isRecord = !!page.collection;
  // "titleAbove" puts a record's title over both columns, so its template leaves it out.
  const isShown = isRecord
    ? getTypeById(page.content_type_id)?.schema.titleAbove
    : hasTitle(page, context.mode, context.drafts);
  if (!isShown && (isRecord || inBanner || /<h1[\s>]/.test(content))) return '';
  return `<h1 class="${isShown ? 'page-title' : 'sr-only'}">${esc(page.fields.title)}</h1>`;
}

/**
 * A story, person or policy through its own template, which prints its body.
 * @param {{ breadcrumbs?: string, side?: string }} [parts] - HTML for a template that
 *   also places those (`"ownColumns": true`)
 */
function renderRecord(page, context, parts = {}) {
  const type = getTypeById(page.content_type_id);
  return type.template({ ...runDriver(type.name, page, context), ...parts, _context: context });
}

/** What search engines and shared links show of a page. */
function describePage({ fields }, { site }) {
  const image = getMedia(fields.image);
  return {
    description: fields.summary?.replace(/\s+/g, ' '),
    image: image && new URL(image.src, site.baseUrl).href,
    noindex: !!fields.hideFromSearch,
  };
}

/**
 * A page's content in two parts: beside the sidebar, and below it over the full width.
 * The second one starts at the row with `fullWidth`, and is empty without one, or with
 * nothing to show above it: something must stay beside the sidebar.
 * @returns {[string, string]} HTML
 */
function renderColumns(rows, context) {
  const start = rows.findIndex(({ fullWidth }) => fullWidth);
  const beside = start > 0 ? renderCompositionGrid(rows.slice(0, start), context) : '';
  if (!beside.trim()) return [renderCompositionGrid(rows, context), ''];
  return [beside, renderCompositionGrid(rows.slice(start), context)];
}

/**
 * Render a page's body, with its sidebar in a column beside it.
 *
 * See resolveSidebar for what is in it, hasTitle for when the title is at the
 * top, and hasBreadcrumbs for when there are links to the pages above.
 *
 * Blocks whose type has `placement: "banner"` stay full width at the top, if
 * they are the first thing on the page. The rows from the one with `fullWidth` on go
 * below the sidebar.
 *
 * A story or person has a template, which puts its fields around the body. With
 * `"ownColumns": true` in its schema, as for a policy, that also has the title, the
 * breadcrumbs and the side column, for details of its own beside the text.
 *
 * @param {boolean} inBanner - See renderTitle
 */
function renderBody(page, inBanner, context) {
  const content = withoutSectionBanners(page.fields.body, context.drafts);
  const above = pagesAbove(page, context.mode);
  const { type, owners, chosen } = resolveSidebar(page, above, context.mode);
  const menu = renderSectionMenu(page, above, context.mode);
  const side = [
    type === 'menu' ? menu : '',
    ...owners.map(({ fields }) => renderCompositionGrid(fields.sidebar || [], context)),
  ].join('');
  const breadcrumbs = hasBreadcrumbs(page, owners, !!menu) ? renderBreadcrumbs(page, above) : '';

  if (page.collection && getTypeById(page.content_type_id)?.schema.ownColumns) {
    return renderRecord(page, context, { breadcrumbs, side });
  }

  const banners = page.collection ? [] : bannerRows(content, context.drafts);
  const bannerHtml = renderCompositionGrid(banners, context);
  const isEmpty = !side.trim();
  const hasColumns = !isEmpty || (type !== 'none' && chosen);
  const rows = content.slice(banners.length);
  const [main, below] = page.collection
    ? [renderRecord(page, context), '']
    : hasColumns
      ? renderColumns(rows, context)
      : [renderCompositionGrid(rows, context), ''];
  const top = renderTitle(page, bannerHtml + main + below, inBanner, context) + bannerHtml + breadcrumbs;
  if (!hasColumns) return top + main;
  return [
    top,
    '<div class="page-columns"><div class="page-content">',
    main,
    // An empty column only takes up its space: there is nothing to announce.
    `</div>${isEmpty ? '' : `<aside class="page-side">${side}</aside>`}</div>`,
    below,
  ].join('');
}

/**
 * A whole HTML document around `body`: that of the layout, or a bare one.
 * @param {string} body
 * @param {Object} options
 * @param {import("../models/entries").Entry|null} [options.layout]
 * @param {{ fields: Object, slug?: string, path?: string }} options.page - What the
 *   <head> is about
 * @param {import("./context.js").Context} options.context - Its `components` get
 *   their scripts
 */
export function renderDocument(body, { layout, page, context }) {
  const { siteConfig, mode } = context;
  if (!layout) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(page.fields.title)}</title>
  <link rel="stylesheet" href="${esc(stylesheetUrl())}">
</head>
<body>
  ${body}
  ${renderScripts(context.components)}
</body>
</html>`;
  }

  // Run the layout through its driver
  const layoutType = getTypeById(layout.content_type_id);
  const layoutContext = buildContext(layout, siteConfig, mode);
  const enrichedLayout = runDriver(layoutType.name, layout, layoutContext);

  // Render through the layout's template
  return layoutType.template(
    {
      ...enrichedLayout,
      body,
      componentScripts: renderScripts(context.components),
      _context: layoutContext,
    },
    {
      data: {
        page: {
          title: page.fields.title,
          slug: page.slug,
          path: page.path,
          locale: context.locale,
          ...describePage(page, siteConfig),
        },
        site: siteConfig,
      },
    },
  );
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
    pagePath: pageEntry.path,
    components: new Set(),
    loadDepartment: () => buildDepartment(pageEntry, pagesAbove(pageEntry, mode), mode),
    request: {
      list: String(query.list),
      page: Math.max(1, Number.parseInt(query.page, 10) || 1),
    },
  };
  const layout = resolveLayout(pageEntry, mode);
  // The id is the target for a layout's "skip to content" link.
  const banner = findSectionBanner(pageEntry, mode, drafts);
  const links = banner ? readSectionLinks(pageEntry, banner, mode, drafts) : [];
  const body = renderBody(pageEntry, !!banner?.isHeadline, { ...context, tagHeadings: true });
  const { html, ids } = placeHeadingIds(
    `<main id="content">${banner ? BANNER_PLACE : ''}${body}</main>`,
    links.flatMap(({ heading }) => heading ?? []),
  );
  const bodyHtml = html.replace(BANNER_PLACE, () => renderSectionBanner(banner, links, ids, context));

  if (!layout) return renderDocument(bodyHtml, { page: pageEntry, context });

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

  return renderDocument(assembledHtml, { layout, page: pageEntry, context });
}

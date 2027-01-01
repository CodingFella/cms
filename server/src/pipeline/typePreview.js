// server/src/pipeline/typePreview.js
// One block of a content type by itself, for the preview in the type editor. The
// type can have changes that aren't saved.

import Handlebars from 'handlebars';
import { resolveLayout } from '../models/pages.js';
import { sanitizeFields } from '../sanitize.js';
import { draftStyles } from '../styles.js';
import { getType } from '../types/registry.js';
import { templateError } from '../types/schemaRules.js';
import { renderRow } from './composition.js';
import { buildContext } from './context.js';
import { runDriver } from './driver.js';
import { renderDocument } from './page.js';

/** The type can't be shown as it is now, e.g. halfway through typing a tag. */
export class TypePreviewError extends Error {}

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** Whether visitors would see nothing: no text, and nothing that shows without it. */
function isBlank(html) {
  const seen = html.replace(/<!--[\s\S]*?-->|<(style|script|noscript)\b[\s\S]*?<\/\1>/gi, '');
  return (
    !/<(img|video|iframe|svg|input|button|summary|hr)\b/i.test(seen) &&
    !seen.replace(/<[^>]*>|&nbsp;/g, '').trim()
  );
}

/**
 * Players don't run in a sandboxed frame. YouTube gives the still image of a video by its
 * ID, which shows instead. Vimeo doesn't, so its videos are a box with the name.
 */
function withoutPlayers(html) {
  const box = "style='position:fixed;inset:0;display:grid;place-items:center;background:#1a1a1a;color:#fff;font:1.25rem sans-serif'";
  return html.replace(/src="https:\/\/player\.vimeo\.com\/video\/[^"]*"/g, `srcdoc="<div ${box}>Vimeo video</div>"`).replace(
    /src="https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})[^"]*"/g,
    (_, id) =>
      `srcdoc="<img alt='' src='https://i.ytimg.com/vi/${id}/hqdefault.jpg' style='position:fixed;inset:0;width:100%;height:100%;object-fit:cover'>"`,
  );
}

/** Put the block where a page would have it: the content, the sidebar, or around both. */
function place(html, { placement, ownBackground }, usedIn) {
  const row = renderRow([{ span: 12, html }]);
  const isInBody = usedIn.includes('page.body');
  if (!isInBody && usedIn.includes('page.sidebar')) {
    return `<main id="content" style="padding-top: 3rem"><div class="page-columns"><div class="page-content"></div><aside class="page-side">${row}</aside></div></main>`;
  }
  // A block that is only for layouts, such as the header
  if (!isInBody && usedIn.length) return row;
  const reachesEdges = placement === 'banner' || ownBackground;
  return `<main id="content"${reachesEdges ? '' : ' style="padding-top: 3rem"'}>${row}</main>`;
}

/**
 * @param {Object} type
 * @param {string} [type.name] - Of a saved type, for its driver and script
 * @param {Object} type.schema
 * @param {string} type.template
 * @param {string[]} [type.usedIn] - Places, as in types/writer.js
 * @param {Object} fields - What the block holds
 * @param {Object} siteConfig
 * @returns {Promise<{ html: string, blank: boolean }>} A whole document. It runs
 *   scripts, and its template may be anyone's draft: show it only in a sandboxed frame
 * @throws {TypePreviewError}
 */
export async function renderTypePreview({ name, schema, template, usedIn }, fields, siteConfig) {
  if (!isObject(schema?.fields) || !isObject(fields)) {
    throw new TypePreviewError('The preview needs fields');
  }
  const problem = templateError(template);
  if (problem) throw new TypePreviewError(`Template: ${problem}`);

  const saved = name ? getType(name) : null;
  const entry = {
    id: 'preview',
    slug: null,
    status: 'pending',
    entry_type: 'block',
    fields: sanitizeFields(schema, fields),
  };
  const context = buildContext(entry, siteConfig, 'preview');
  context.components = new Set(saved?.hasComponent ? [name] : []);

  let block;
  try {
    const data = saved ? runDriver(name, entry, context) : entry.fields;
    block = Handlebars.compile(template)({ ...data, _context: context });
  } catch (err) {
    throw new TypePreviewError(`Template: ${err.message}`);
  }

  const content = place(withoutPlayers(block), { ...saved?.schema, ...schema }, Array.isArray(usedIn) ? usedIn : []);
  const body = `${content}<script type="module" src="/assets/js/preview-frame.js"></script>`;
  const page = { fields: { title: schema.label || 'Preview' }, parent_id: null };
  const html = renderDocument(body, { layout: resolveLayout(page, 'preview'), page, context });

  const css = await draftStyles(template);
  return {
    html: css ? html.replace('</head>', () => `<style>${css}</style></head>`) : html,
    blank: isBlank(block),
  };
}

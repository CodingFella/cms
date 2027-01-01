// src/pipeline/composition.js

import { getEntry, getApprovedFields } from '../models/entries.js';
import { getAllTypes, getType, getTypeById } from '../types/registry.js';
import { isContent } from '../content.js';
import { runDriver } from './driver.js';
import { tagHeadings } from './headingIds.js';
import { renderBlock } from './renderer.js';
import { buildContext } from './context.js';
import { backgroundClass } from './backgrounds.js';

/**
 * One row of the grid. `row` is what the CSS for the space between blocks goes by.
 * The gaps have a limit because there are 11: with large text they would be wider
 * than a phone.
 * @param {{ span: number, html: string }[]} cells
 */
export function renderRow(cells) {
  const html = cells.map((cell) => `<div class="col-span-${cell.span}">${cell.html}</div>`).join('');
  return `<div class="row grid grid-cols-12 gap-x-[min(1.5rem,2%)] gap-y-6 side:block">${html}</div>`;
}

/**
 * One row with a photo and the text that runs around it. The photo's cell has no
 * column class, because it isn't in the grid.
 * @param {{ html: string, side: 'left'|'right' }} photo
 * @param {{ span: number, html: string }} text
 */
function renderFloatRow(photo, text) {
  return `<div class="row float-row"><div class="float-photo" data-side="${photo.side}">${photo.html}</div><div class="col-span-${text.span}">${text.html}</div></div>`;
}

/** Whether a type is what pages use for their plain text. */
const isTextType = ({ name }) =>
  getAllTypes().some(({ schema }) => Object.values(schema.fields).some(({ textType }) => textType === name));

/**
 * The blocks of a row that can be shown, with the fields to show: approved (live)
 * or draft (preview).
 */
function resolveRow({ row, background }, context) {
  const blocks = [];
  let color = backgroundClass(background);
  for (const { blockId, span } of row) {
    const entry = context.drafts?.get(blockId) ?? getEntry(blockId);
    if (!entry || (context.mode === 'live' && entry.status === 'inactive')) continue;
    const fields = context.mode === 'live' ? getApprovedFields(entry) : entry.fields;
    if (!fields) continue;
    const type = getTypeById(entry.content_type_id);
    if (type.schema.ownBackground) color = null;
    blocks.push({ entry: { ...entry, fields }, type, span });
  }
  return { blocks, background: color };
}

/** The side that a block lets text run around it, or null. */
function sideOf(type, fields) {
  const side = fields[type.schema.floatField];
  return ['left', 'right'].includes(side) ? side : null;
}

/**
 * The HTML of one block on a page.
 * @param {Object} entry - With the fields to show
 * @param {import("../types/registry.js").TypeDefinition} type
 * @param {import("./context").Context} context - Of the page, or the block it is in
 * @param {boolean} [isFloated]
 */
export function renderEntry(entry, type, context, isFloated = false) {
  // Build context for THIS block, inheriting mode from the parent context
  const blockContext = buildContext(entry, context.siteConfig, context.mode);

  // Shared by every block on the page, however deeply nested, so that
  // renderPage can load each type's client script once.
  blockContext.components = context.components;
  blockContext.request = context.request;
  blockContext.pagePath = context.pagePath;
  blockContext.loadDepartment = context.loadDepartment;
  blockContext.isFloated = isFloated;
  blockContext.section = context.section;
  if (type.hasComponent) context.components?.add(type.name);

  return renderBlock(type.name, runDriver(type.name, entry, blockContext), blockContext);
}

/**
 * The HTML of a content field (see content.js). Also takes the HTML of a richText
 * field, so that a partial can print either.
 * @param {Object[]|string} content
 * @param {import("./context").Context} context - Of the block that it is in
 */
export function renderContent(content, context) {
  const textBlock = (html) => `<div class="rich-text rich-text-compact">${html}</div>`;
  if (!Array.isArray(content)) return content ? textBlock(content) : '';

  if (!isContent(content)) return ''; // only what is, was sanitized
  const parts = content.filter(({ text, type }) => text || getType(type));
  let photo = null; // the one that the text in this part runs around
  return parts
    .map(({ text, type: name, fields }, index) => {
      if (name) {
        const type = getType(name);
        const side = parts[index + 1]?.text ? sideOf(type, fields) : null;
        // An id of its own, because templates build those of their elements from it.
        context.contentBlocks = (context.contentBlocks || 0) + 1;
        const { id, status } = context.meta;
        const entry = { id: `${id}-${context.contentBlocks}`, slug: null, status, entry_type: 'block', fields };
        const html = renderEntry(entry, type, context, !!side);
        if (!side) return html.trim() && `<div class="content-block">${html}</div>`;
        photo = { html, side };
        return '';
      }
      const around = photo;
      photo = null;
      return around?.html.trim()
        ? `<div class="content-block float-row"><div class="float-photo" data-side="${around.side}">${around.html}</div>${textBlock(text)}</div>`
        : textBlock(text);
    })
    .join('');
}

/** The side of a photo that the text in the next row runs around, or null. */
function floatSide({ blocks, background }, next) {
  if (blocks.length !== 1 || next?.blocks.length !== 1 || next.background !== background) return null;
  const [{ entry, type }] = blocks;
  return isTextType(next.blocks[0].type) ? sideOf(type, entry.fields) : null;
}

/**
 * Takes a page's specifications and places content in the grid. Used by Handlebars helper.
 * From context, knows if this is Live or Preview
 * Neighboring rows with the same background go in one band, without gaps between them.
 * @param {object} compositionData - json data that details rows
 * @param {import("./context").Context} context
 * @return {string} wrapped html content in 12-col grid
 */
export function renderCompositionGrid(compositionData, context) {
  if (!compositionData || compositionData.length === 0) return '';

  // Without empty rows, e.g. of a block that isn't approved yet
  const rows = compositionData.map((row) => resolveRow(row, context)).filter(({ blocks }) => blocks.length);
  const bands = []; // { background, html }
  let photo = null; // the one that the text in this row runs around

  rows.forEach((row, index) => {
    const side = floatSide(row, rows[index + 1]);
    const cells = row.blocks.map(({ entry, type, span }) => {
      const html = renderEntry(entry, type, context, !!side);
      return { span, html: context.tagHeadings ? tagHeadings(html, entry.id) : html };
    });
    if (side) {
      photo = { html: cells[0].html, side };
      return;
    }

    const html = photo ? renderFloatRow(photo, cells[0]) : renderRow(cells);
    photo = null;
    const last = bands.at(-1);
    if (last?.background === row.background) last.html += html;
    else bands.push({ background: row.background, html });
  });

  return bands
    .map(({ background, html }) =>
      background ? `<div class="band ${background}">${html}</div>` : html,
    )
    .join('');
}

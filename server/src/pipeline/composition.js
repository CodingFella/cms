// src/pipeline/composition.js

import { getEntry, getApprovedFields } from '../models/entries.js';
import { getAllTypes, getTypeById } from '../types/registry.js';
import { runDriver } from './driver.js';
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

/** The side of a photo that the text in the next row runs around, or null. */
function floatSide({ blocks, background }, next) {
  if (blocks.length !== 1 || next?.blocks.length !== 1 || next.background !== background) return null;
  const [{ entry, type }] = blocks;
  const side = entry.fields[type.schema.floatField];
  return ['left', 'right'].includes(side) && isTextType(next.blocks[0].type) ? side : null;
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
      // Build context for THIS block, inheriting mode from the parent context
      const blockContext = buildContext(entry, context.siteConfig, context.mode);

      // Shared by every block on the page, however deeply nested, so that
      // renderPage can load each type's client script once.
      blockContext.components = context.components;
      blockContext.request = context.request;
      blockContext.loadDepartment = context.loadDepartment;
      blockContext.isFloated = !!side;
      if (type.hasComponent) context.components?.add(type.name);

      const enriched = runDriver(type.name, entry, blockContext);
      return { span, html: renderBlock(type.name, enriched, blockContext) };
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

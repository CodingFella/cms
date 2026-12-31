// src/pipeline/composition.js

import { getEntry, getApprovedFields } from '../models/entries.js';
import { getTypeById } from '../types/registry.js';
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
 * Takes a page's specifications and places content in the grid. Used by Handlebars helper.
 * From context, knows if this is Live or Preview
 * Neighboring rows with the same background go in one band, without gaps between them.
 * @param {object} compositionData - json data that details rows
 * @param {import("./context").Context} context
 * @return {string} wrapped html content in 12-col grid
 */
export function renderCompositionGrid(compositionData, context) {
  if (!compositionData || compositionData.length === 0) return '';

  const isLive = context.mode === 'live';
  const bands = []; // { background, html }

  for (const row of compositionData) {
    const cells = [];
    let background = backgroundClass(row.background);

    for (const cell of row.row) {
      const entry = context.drafts?.get(cell.blockId) ?? getEntry(cell.blockId);
      if (!entry) continue;

      // Determine which fields to render: approved (live) or draft (preview)
      let renderFields;
      if (isLive) {
        if (entry.status === 'inactive') continue;
        renderFields = getApprovedFields(entry);
        if (!renderFields) continue;
      } else {
        // Preview shows the current draft
        renderFields = entry.fields;
      }

      const type = getTypeById(entry.content_type_id);
      const blockEntry = { ...entry, fields: renderFields };

      // Build context for THIS block, inheriting mode from the parent context
      const blockContext = buildContext(
        blockEntry,
        context.siteConfig,
        context.mode,
      );

      // Shared by every block on the page, however deeply nested, so that
      // renderPage can load each type's client script once.
      blockContext.components = context.components;
      blockContext.request = context.request;
      blockContext.loadDepartment = context.loadDepartment;
      if (type.schema.ownBackground) background = null;
      if (type.hasComponent) context.components?.add(type.name);

      const enriched = runDriver(type.name, blockEntry, blockContext);
      const blockHtml = renderBlock(type.name, enriched, blockContext);

      cells.push({ span: cell.span, html: blockHtml });
    }

    if (!cells.length) continue; // e.g. a block that isn't approved yet
    const html = renderRow(cells);
    const last = bands.at(-1);
    if (last?.background === background) last.html += html;
    else bands.push({ background, html });
  }

  return bands
    .map(({ background, html }) =>
      background ? `<div class="band ${background}">${html}</div>` : html,
    )
    .join('');
}

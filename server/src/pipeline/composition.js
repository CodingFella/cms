// src/pipeline/composition.js

import { getEntry } from '../models/entries.js';
import { getTypeById } from '../types/registry.js';
import { runDriver } from './driver.js';
import { renderBlock } from './renderer.js';

/**
 * Takes a page's specifications and places content in the grid. Used by Handlebars helper
 * @param {object} compositionData - json data that details rows
 * @param {import("./context").Context} context
 * @return {string} wrapped html content in 12-col grid
 */
export function renderCompositionGrid(compositionData, context) {
  if (!compositionData || compositionData.length === 0) return '';

  let html = '';

  for (const row of compositionData) {
    let rowHtml = '';

    for (const cell of row.row) {
      const entry = getEntry(cell.blockId);
      if (!entry) continue;

      // Skip unapproved blocks on the live site
      if (context.mode === 'live' && entry.status !== 'approved') continue;

      const type = getTypeById(entry.content_type_id);
      const enriched = runDriver(type.name, entry, context.siteConfig);
      const blockHtml = renderBlock(type.name, enriched, context);

      /*
                TODO: optimize with this for full rows
                if (row.row.length === 1 && row.row[0].span === 12) {
                    html += blockHtml;  // no grid wrapper needed
                } else {
                    html += `<div class="grid grid-cols-12 gap-6">${rowHtml}</div>`;
                }
            */

      rowHtml += `<div class="col-span-${cell.span}">${blockHtml}</div>`;
    }

    html += `<div class="grid grid-cols-12 gap-6">${rowHtml}</div>`;
  }

  return html;
}

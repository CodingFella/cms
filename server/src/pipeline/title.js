// server/src/pipeline/title.js

import { getApprovedFields, getEntry } from '../models/entries.js';
import { getTypeById } from '../types/registry.js';

/**
 * The rows at the start of a page's body that go full width at the top, because
 * their type has `placement: "banner"`.
 * @param {object[]} [body]
 * @param {Map<string, import('../models/entries.js').Entry>} [drafts] - See renderPage
 */
export function bannerRows(body = [], drafts) {
  const first = body.findIndex((row) => {
    const block = blockOf(row, drafts);
    return !block || getTypeById(block.content_type_id)?.schema.placement !== 'banner';
  });
  return first === -1 ? body : body.slice(0, first);
}

function blockOf({ row }, drafts) {
  const { blockId } = row[0] || {};
  return drafts?.get(blockId) ?? (blockId && getEntry(blockId));
}

/**
 * Whether a page shows its title at the top. Its `showTitle` field decides;
 * without a choice, a page does unless a banner with an `h1` takes that place.
 * The home page doesn't either, because its title is only a name for editors.
 * @param {import('../models/entries.js').Entry} page
 * @param {string} mode - 'live' | 'preview'
 * @param {Map<string, import('../models/entries.js').Entry>} [drafts] - See renderPage
 */
export function hasTitle(page, mode, drafts) {
  if (typeof page.fields.showTitle === 'boolean') return page.fields.showTitle;
  if (page.path === '/home') return false;
  return !bannerRows(page.fields.body, drafts).some((row) => {
    const block = blockOf(row, drafts);
    const fields = mode === 'live' ? getApprovedFields(block) : block.fields;
    return Object.values(fields || {}).some((value) => value?.level === 'h1' && value.text);
  });
}

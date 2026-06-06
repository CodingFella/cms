// src/models/pages.js
// compute URL path for a page

import { get } from '../db/index.js';
import { getEntry } from './entries.js';

/**
 * Computes path of pages, recursively
 * @param {import("./entries.js").Entry} pageEntry
 * @returns path to page
 */
export function computePath(pageEntry) {
  const slugs = [];
  let current = pageEntry;

  while (current) {
    if (current.slug) slugs.unshift(current.slug);
    current = current.parent_id ? getEntry(current.parent_id) : null;
  }

  return '/' + slugs.join('/');
}

/**
 * Returns what layout the pageEntry should be using, whether inherited,
 * already set, or falls back to default
 * @param {import("./entries.js").Entry} pageEntry
 */
export function resolveLayout(pageEntry) {
  // 1. Explicit layout on the page
  if (pageEntry.layout_id) {
    const layout = getEntry(pageEntry.layout_id);
    // TODO: make this use the latest approved version instead of checking if it currently is approved. maybe in phase 3/4
    if (layout && layout.status === 'approved') return layout;
  }

  // 2. Walk up the parent chain
  let current = pageEntry;
  while (current.parent_id) {
    current = getEntry(current.parent_id);
    if (current.layout_id) {
      const layout = getEntry(current.layout_id);
      // TODO: same as previous
      if (layout && layout.status === 'approved') return layout;
    }
  }

  // 3. Fall back to the default layout
  // TODO: same as previous
  const defaultLayout = get(
    `SELECT * FROM entries 
         WHERE entry_type = 'layout' 
         AND status = 'approved' 
         AND deleted_at IS NULL 
         AND json_extract(fields, '$.isDefault') = true`,
  );
  if (defaultLayout) {
    const parsed = getEntry(defaultLayout.id);
    return parsed;
  }

  // 4. No layout
  return null;
}

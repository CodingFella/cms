// src/models/pages.js
// compute URL path for a page

import { get } from '../db/index.js';
import { getApprovedFields, getEntry } from './entries.js';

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
 * @param {import("./entries.js").Entry} pageEntry - With the fields to render:
 *   approved ones for live, the draft for preview
 */
export function resolveLayout(pageEntry, mode) {
  // Preview/draft modes may use an unapproved (pending) layout so editors can
  // preview layout edits before approving; otherwise only approved layouts go
  // live. (Live still renders the row's current fields — using the approved
  // *revision's* fields is a deeper TODO for phase 3/4.)
  const allowDraft = mode === 'preview' || mode === 'draft';
  const usable = (layout) =>
    layout &&
    (allowDraft ? layout.status !== 'inactive' : layout.status === 'approved');

  // 1. Explicit layout on the page
  // (from its fields, not `layout_id`, which already follows the draft)
  if (pageEntry.fields.layout) {
    const layout = getEntry(pageEntry.fields.layout);
    if (usable(layout)) return layout;
  }

  // 2. Walk up the parent chain
  let current = pageEntry;
  while (current?.parent_id) {
    current = getEntry(current.parent_id);
    const fields = (!allowDraft && current && getApprovedFields(current)) || current?.fields;
    if (fields?.layout) {
      const layout = getEntry(fields.layout);
      if (usable(layout)) return layout;
    }
  }

  // 3. Fall back to the default layout
  const defaultLayout = get(
    `SELECT * FROM entries
         WHERE entry_type = 'layout'
         AND status ${allowDraft ? "!= 'inactive'" : "= 'approved'"}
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

// src/models/pages.js
// compute URL path for a page

import { all, get, run } from '../db/index.js';
import { asLive, getEntry } from './entries.js';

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

/** A URL can't go live, e.g. because another page is still live there. */
export class LiveUrlError extends Error {
  name = 'LiveUrlError';
}

/** The page as visitors see it, or its draft if it was never published. */
function livePage(id) {
  const page = getEntry(id);
  return page?.approved_revision_id ? asLive(page) : page;
}

/**
 * The pages above a page, nearest first.
 * @param {import("./entries.js").Entry} page - With its live values for live
 * @param {string} mode - 'live' | 'preview'. Live leaves out pages that were
 *   never published
 * @returns {import("./entries.js").Entry[]}
 */
export function pagesAbove(page, mode) {
  const live = mode !== 'preview';
  const above = new Map();
  let id = page.parent_id;
  while (id && !above.has(id) && id !== page.id) {
    const parent = live ? livePage(id) : getEntry(id);
    if (!parent) break;
    above.set(id, parent);
    id = parent.parent_id;
  }
  return [...above.values()].filter((p) => !live || p.approved_revision_id);
}

/** Like computePath, but only with URL changes that were approved. */
function computeLivePath(id) {
  const slugs = [];
  const seen = new Set();
  for (let page = livePage(id); page; page = page.parent_id && livePage(page.parent_id)) {
    // Pages that swap places can be in a loop while only one move is approved.
    if (seen.has(page.id)) {
      throw new LiveUrlError(
        'This page is moving under one that is still live below it. Publish that page first.',
      );
    }
    seen.add(page.id);
    slugs.unshift(page.slug);
  }
  return '/' + slugs.join('/');
}

/**
 * Check the new live URLs of pages. Do this last, when every page has its own.
 * @param {string[]} ids
 * @throws {LiveUrlError} If another page is live at one of them
 */
function assertLiveUrlsFree(ids) {
  for (const id of ids) {
    const { live_path: path } = getEntry(id);
    const other = get(
      'SELECT id FROM entries WHERE live_path = ? AND id != ? AND deleted_at IS NULL',
      [path, id],
    );
    if (other) {
      const { title } = getEntry(other.id).fields;
      throw new LiveUrlError(`"${title}" is still live at ${path}. Publish its new URL first.`);
    }
  }
}

/**
 * Work out anew where pages are live, for example after they were deleted for
 * a while. Doesn't publish changes to their URLs.
 * @param {string[]} ids - Pages that have an approved revision
 * @throws {LiveUrlError} If another page is live at a resulting URL
 */
export function setLivePaths(ids) {
  for (const id of ids) {
    run('UPDATE entries SET live_path = ? WHERE id = ?', [computeLivePath(id), id]);
  }
  assertLiveUrlsFree(ids);
}

/**
 * Publish a page's URL: its draft slug and parent become the live ones. Live
 * pages below it move along.
 * @param {string} id - A page that has an approved revision
 * @throws {LiveUrlError} If another page is live at a resulting URL
 */
export function publishUrl(id) {
  run('UPDATE entries SET live_slug = slug, live_parent_id = parent_id WHERE id = ?', [id]);

  const moved = [];
  (function update(pageId) {
    const page = getEntry(pageId);
    if (page.approved_revision_id) {
      const path = computeLivePath(pageId);
      // Then those below stay where they are too, and there can be thousands.
      if (path === page.live_path) return;
      run('UPDATE entries SET live_path = ? WHERE id = ?', [path, pageId]);
      moved.push(pageId);
    }
    if (page.collection) return; // it can't have pages below it
    // Not one condition with OR or CASE, which would read every page.
    const children = all(
      `SELECT id FROM entries
       WHERE parent_id = ? AND approved_revision_id IS NULL
         AND entry_type = 'page' AND deleted_at IS NULL
       UNION ALL
       SELECT id FROM entries
       WHERE live_parent_id = ? AND approved_revision_id IS NOT NULL
         AND entry_type = 'page' AND deleted_at IS NULL`,
      [pageId, pageId],
    );
    for (const child of children) update(child.id);
  })(id);

  assertLiveUrlsFree(moved);
}

/**
 * Returns what layout the pageEntry should be using, whether inherited,
 * already set, or falls back to default
 * @param {import("./entries.js").Entry} pageEntry - With the fields to render:
 *   approved ones for live, the draft for preview
 * @returns {import("./entries.js").Entry|null} The layout, likewise with the
 *   fields to render
 */
export const resolveLayout = (pageEntry, mode) => findLayout(pageEntry, mode).layout;

/**
 * The same, with the page that picked the layout: itself or one above, or null
 * for the default.
 * @returns {{ layout: import("./entries.js").Entry|null,
 *   from: import("./entries.js").Entry|null }}
 */
export function findLayout(pageEntry, mode) {
  // Preview shows a layout's draft. Live shows its approved revision, and keeps
  // doing so while newer edits wait, so don't gate on `status` here.
  const allowDraft = mode === 'preview' || mode === 'draft';
  const usable = (layout) =>
    layout &&
    layout.status !== 'inactive' &&
    (allowDraft || layout.approved_revision_id);
  const toRender = (layout) => (allowDraft ? layout : asLive(layout));

  // 1. Explicit layout on the page
  // (from its fields, not `layout_id`, which already follows the draft)
  if (pageEntry.fields.layout) {
    const layout = getEntry(pageEntry.fields.layout);
    if (usable(layout)) return { layout: toRender(layout), from: pageEntry };
  }

  // 2. Walk up the parent chain
  let current = pageEntry;
  while (current?.parent_id) {
    current = allowDraft ? getEntry(current.parent_id) : livePage(current.parent_id);
    if (current?.fields.layout) {
      const layout = getEntry(current.fields.layout);
      if (usable(layout)) return { layout: toRender(layout), from: current };
    }
  }

  // 3. Fall back to the default layout
  // (live goes by the approved "is default" setting, not the draft one)
  const defaultLayout = get(
    allowDraft
      ? `SELECT id FROM entries
         WHERE entry_type = 'layout' AND status != 'inactive' AND deleted_at IS NULL
         AND json_extract(fields, '$.isDefault') = true`
      : `SELECT entries.id FROM entries
         JOIN revisions ON revisions.id = entries.approved_revision_id
         WHERE entry_type = 'layout' AND status != 'inactive' AND deleted_at IS NULL
         AND json_extract(revisions.fields, '$.isDefault') = true`,
  );
  if (defaultLayout) return { layout: toRender(getEntry(defaultLayout.id)), from: null };

  // 4. No layout
  return { layout: null, from: null };
}

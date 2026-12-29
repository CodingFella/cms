// server/src/models/tree.js
// The page tree: pages, and links to other places, in the order set by hand.
// Stories and people have a page above them too, but aren't in it (records.js).

import { all, run, transaction } from '../db/index.js';
import { ValidationError } from '../validation.js';
import { asLive, getEntry } from './entries.js';
import { countRecords } from './records.js';

const IN_ORDER = 'ORDER BY position, created_at, rowid';

/** Someone else changed the tree since it was loaded. */
export class TreeChangedError extends Error {
  name = 'TreeChangedError';
}

/**
 * @param {string|null} parentId - The page to put something below
 * @param {string|null} [collection] - Set for a story or person, which needs one
 * @throws {TreeChangedError} If that page is gone
 * @throws {ValidationError} If nothing can be below it
 */
export function assertParent(parentId, collection) {
  if (!parentId) {
    if (collection) throw new ValidationError({ parent: 'Choose a section' });
    return;
  }
  const parent = getEntry(parentId);
  if (!parent) {
    throw new TreeChangedError('The page above this one was deleted. Reload and try again.');
  }
  if (parent.collection) {
    throw new ValidationError({ parent: "Stories and people can't have pages below them" });
  }
}

/** The ids of a page and all pages below it, with its stories and people. */
export function pagesFrom(pageId) {
  // The + is there for the same reason as in recomputeDescendantPaths.
  return all(
    `WITH RECURSIVE tree(id) AS (
       SELECT ?
       UNION
       SELECT entries.id FROM entries JOIN tree ON entries.parent_id = tree.id
       WHERE +entry_type = 'page' AND deleted_at IS NULL)
     SELECT id FROM tree`,
    [pageId],
  ).map(({ id }) => id);
}

/**
 * @returns {(import('./entries.js').Entry & { records_below: number })[]} Every page
 *   and link, in order, with how many stories and people are right below it
 */
export function listTree() {
  const records = countRecords();
  return all(
    `SELECT id FROM entries
     WHERE entry_type IN ('page', 'link') AND collection IS NULL AND deleted_at IS NULL ${IN_ORDER}`,
  ).map(({ id }) => ({ ...getEntry(id), records_below: records[id] || 0 }));
}

/**
 * The pages and links right below a page, in order.
 * @param {string} pageId
 * @param {string} mode - 'preview' for drafts. Anything else is live: only what
 *   is published, where it is published
 */
export function childrenOf(pageId, mode) {
  if (mode === 'preview') {
    return all(
      `SELECT id FROM entries
       WHERE entry_type IN ('page', 'link') AND collection IS NULL AND parent_id = ?
         AND deleted_at IS NULL ${IN_ORDER}`,
      [pageId],
    ).map(({ id }) => getEntry(id));
  }
  return all(
    `SELECT id FROM entries
     WHERE approved_revision_id IS NOT NULL AND collection IS NULL AND deleted_at IS NULL
       AND ((entry_type = 'page' AND live_parent_id = ?) OR (entry_type = 'link' AND parent_id = ?))
     ${IN_ORDER}`,
    [pageId, pageId],
  ).map(({ id }) => asLive(getEntry(id)));
}

/**
 * Put the pages and links below a page in a new order.
 * @param {string|null} parentId - null for the top level
 * @param {string[]} ids - All of them, once each
 * @throws {TreeChangedError} If they are not the ones that are there now
 */
export const reorderTree = transaction((parentId, ids) => {
  const current = all(
    `SELECT id FROM entries
     WHERE entry_type IN ('page', 'link') AND collection IS NULL AND parent_id IS ?
       AND deleted_at IS NULL`,
    [parentId],
  );
  const wanted = new Set(ids);
  if (ids.length !== current.length || !current.every(({ id }) => wanted.has(id))) {
    throw new TreeChangedError('The pages here have changed. Reload and try again.');
  }
  ids.forEach((id, i) => run('UPDATE entries SET position = ? WHERE id = ?', [i + 1, id]));
});

// server/src/models/deleted.js
// Deleted pages and links, and bringing them back.
//
// Everything deleted at once has the same `deleted_at`, so that is what tells
// which pages, blocks and links belong to one delete.

import { all, get, run, transaction } from '../db/index.js';
import { getEntry, recomputeDescendantPaths } from './entries.js';
import { computePath, setLivePaths } from './pages.js';

/** Something has to be done first before this can be restored. */
export class RestoreError extends Error {
  name = 'RestoreError';
}

const labelOf = (row) => {
  const { title, label } = JSON.parse(row.fields);
  return title || label || 'Untitled';
};

/** A deleted page or link with all that was deleted along with it. */
const deletedWith = ({ id, deleted_at: deletedAt }) =>
  all(
    `WITH RECURSIVE tree(id) AS (
       SELECT ?
       UNION
       SELECT entries.id FROM entries JOIN tree ON entries.parent_id = tree.id
       WHERE deleted_at = ?)
     SELECT entries.* FROM entries JOIN tree USING (id)`,
    [id, deletedAt],
  );

/**
 * A page above these, in the draft or on the live site, that was deleted
 * separately. They have no place to go back to until it is restored.
 */
function deletedAbove(rows) {
  const ids = JSON.stringify(rows.map(({ id }) => id));
  const above = JSON.stringify(
    rows.flatMap(({ parent_id: draft, live_parent_id: live }) => [draft, live]).filter(Boolean),
  );
  return get(
    `SELECT fields FROM entries
     WHERE deleted_at IS NOT NULL
       AND id IN (SELECT value FROM json_each(?))
       AND id NOT IN (SELECT value FROM json_each(?))`,
    [above, ids],
  );
}

/**
 * What was deleted, latest first: one item for each delete, not for each page.
 * @returns {{ id: string, entry_type: 'page'|'link', title: string, url: string,
 *   deleted_at: string, pages_below: number, live: boolean,
 *   restore_first: string|null }[]} `live`: restoring puts something on the live
 *   site; `restore_first`: the title of a deleted page above
 */
export function listDeleted() {
  return all(
    `SELECT entries.* FROM entries LEFT JOIN entries above ON above.id = entries.parent_id
     WHERE entries.entry_type IN ('page', 'link') AND entries.deleted_at IS NOT NULL
       AND above.deleted_at IS NOT entries.deleted_at
     ORDER BY entries.deleted_at DESC, entries.rowid DESC`,
  ).map((row) => {
    const rows = deletedWith(row);
    const above = deletedAbove(rows);
    const isPage = row.entry_type === 'page';
    return {
      id: row.id,
      entry_type: row.entry_type,
      title: labelOf(row),
      // The pages above may have another URL by now.
      url: isPage ? (above ? row.path : computePath(row)) : JSON.parse(row.fields).url || '',
      deleted_at: row.deleted_at,
      pages_below: rows.filter((r) => r.entry_type === 'page').length - (isPage ? 1 : 0),
      live: rows.some((r) => ['page', 'link'].includes(r.entry_type) && r.approved_revision_id),
      restore_first: above ? labelOf(above) : null,
    };
  });
}

/**
 * Undo a delete: the page or link is back where it was, with all that was
 * deleted along with it. What was live is live again, and what waited for
 * approval still does.
 * @param {string} id
 * @returns {import('./entries.js').Entry|null} null if no such page or link is
 *   deleted
 * @throws {RestoreError} If a page above is deleted too, or another page has
 *   the URL now
 * @throws {import('./pages.js').LiveUrlError} If another page is live there
 */
export const restoreEntry = transaction((id) => {
  const row = get(
    `SELECT * FROM entries
     WHERE id = ? AND entry_type IN ('page', 'link') AND deleted_at IS NOT NULL`,
    [id],
  );
  if (!row) return null;

  const rows = deletedWith(row);
  const above = deletedAbove(rows);
  if (above) {
    throw new RestoreError(`"${labelOf(above)}" above it was deleted too. Restore that page first.`);
  }
  // Below the page itself nothing can have taken a place, as it was gone.
  const other =
    row.entry_type === 'page' &&
    get(
      `SELECT fields, path FROM entries
       WHERE entry_type = 'page' AND parent_id IS ? AND slug = ? AND deleted_at IS NULL`,
      [row.parent_id, row.slug],
    );
  if (other) {
    throw new RestoreError(
      `"${labelOf(other)}" is at ${other.path} now. Change the URL of that page first.`,
    );
  }

  run('UPDATE entries SET deleted_at = NULL WHERE id IN (SELECT value FROM json_each(?))', [
    JSON.stringify(rows.map((r) => r.id)),
  ]);
  if (row.entry_type === 'page') {
    // The pages above may have another URL by now.
    run('UPDATE entries SET path = ? WHERE id = ?', [computePath(row), id]);
    recomputeDescendantPaths(id);
    setLivePaths(
      rows.filter((r) => r.entry_type === 'page' && r.approved_revision_id).map((r) => r.id),
    );
  }
  return getEntry(id);
});

// editor/src/hooks/useDeleteEntry.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Delete an entry after a confirmation prompt.
 * The server soft-deletes. A page goes with its blocks and all pages below it,
 * and layout deletes are refused (409) while pages still reference them.
 *
 * @param {string} type - Content type name (e.g. 'page', 'layout')
 * @param {string} id - Entry ID
 * @param {Function} onDeleted - Called after a successful delete
 */
export function useDeleteEntry(type, id, onDeleted) {
  const api = useApi();
  const [deleting, setDeleting] = useState(false);

  /** @param {number} [pagesBelow] - The server refuses if there are others */
  async function deleteEntry(label, pagesBelow = 0) {
    const below = pagesBelow
      ? ` and the ${pagesBelow === 1 ? 'page' : `${pagesBelow} pages`} below it`
      : '';
    // ponytail: native confirm/alert; swap for a modal + toast when a design exists
    const undo =
      type === 'layout'
        ? "This can't be undone here."
        : 'You can bring it back from "Deleted pages".';
    if (!window.confirm(`Delete "${label}"${below}? ${undo}`)) return;

    setDeleting(true);
    try {
      const query = pagesBelow ? `?pagesBelow=${pagesBelow}` : '';
      await api(`/editor/entries/${type}/${id}${query}`, { method: 'DELETE' });
      onDeleted?.();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return { deleteEntry, deleting };
}

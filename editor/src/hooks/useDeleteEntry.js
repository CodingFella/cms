// editor/src/hooks/useDeleteEntry.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Delete an entry after a confirmation prompt.
 * The server soft-deletes; page deletes cascade to owned blocks, and layout
 * deletes are refused (409) while pages still reference them.
 *
 * @param {string} type - Content type name (e.g. 'page', 'layout')
 * @param {string} id - Entry ID
 * @param {Function} onDeleted - Called after a successful delete
 */
export function useDeleteEntry(type, id, onDeleted) {
  const api = useApi();
  const [deleting, setDeleting] = useState(false);

  async function deleteEntry(label) {
    // ponytail: native confirm/alert; swap for a modal + toast when a design exists
    if (!window.confirm(`Delete "${label}"? This can't be undone here.`)) return;

    setDeleting(true);
    try {
      await api(`/editor/entries/${type}/${id}`, { method: 'DELETE' });
      onDeleted?.();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return { deleteEntry, deleting };
}

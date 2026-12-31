// editor/src/hooks/useApprove.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Approve a page, layout or link, which publishes it whole, blocks included.
 *
 * @param {Object}   entry
 * @param {Function} onApproved  - (updatedEntry) => void
 * @returns {{ approve, approving, error, refused }} refused: the error is that there are
 *   errors in the content
 */
export function useApprove(entry, onApproved) {
  const api = useApi();
  const [approving, setApproving] = useState(false);
  const [failure, setFailure] = useState(null); // { id, message, refused }

  async function approve() {
    setApproving(true);
    setFailure(null);
    try {
      const data = await api(`/editor/entries/${entry.entry_type}/${entry.id}/approve`, {
        method: 'POST',
      });
      onApproved?.(data.data);
    } catch (err) {
      setFailure({ id: entry.id, message: err.message, refused: !!err.fields });
    } finally {
      setApproving(false);
    }
  }

  // The message is about the entry it was on, and another one may be open by now.
  const current = failure?.id === entry?.id ? failure : null;
  return { approve, approving, error: current?.message, refused: !!current?.refused };
}
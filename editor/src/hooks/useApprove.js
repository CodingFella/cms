// editor/src/hooks/useApprove.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Approve a page, layout or link, which publishes it whole, blocks included.
 *
 * @param {Object}   entry
 * @param {Function} onApproved  - (updatedEntry) => void
 * @returns {{ approve, approving, error }}
 */
export function useApprove(entry, onApproved) {
  const api = useApi();
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState(null);

  async function approve() {
    setApproving(true);
    setError(null);
    try {
      const data = await api(`/editor/entries/${entry.entry_type}/${entry.id}/approve`, {
        method: 'POST',
      });
      onApproved?.(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setApproving(false);
    }
  }

  return { approve, approving, error };
}
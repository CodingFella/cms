// editor/src/hooks/useApprove.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Approve a page (page-wide approval — cascades to pending child blocks
 * on the server via approveEntry). Refreshes page state on success.
 *
 * @param {Object}   page        - The page entry
 * @param {Function} onApproved  - (updatedPage) => void
 * @returns {{ approve, approving, error }}
 */
export function useApprove(page, onApproved) {
  const api = useApi();
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState(null);

  async function approve() {
    setApproving(true);
    setError(null);
    try {
      const data = await api(`/editor/entries/page/${page.id}/approve`, {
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
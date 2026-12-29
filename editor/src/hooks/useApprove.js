// editor/src/hooks/useApprove.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Approve a page or layout, which publishes it whole, blocks included.
 *
 * @param {Object}   page        - The page or layout entry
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
// editor/src/hooks/usePageEntry.js

import { useState, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Fetch a single page entry by ID, with loading and error states.
 *
 * @param {string} id - The page entry ID (from the URL param). Null/undefined → no fetch.
 * @returns {{ page, setPage, loading, error }}
 */
export function usePageEntry(id) {
  const api = useApi();
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) {
      setPage(null);
      setLoading(false);
      return;
    }

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api(`/editor/entries/page/${id}`);
        setPage(data.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  return { page, setPage, loading, error };
}
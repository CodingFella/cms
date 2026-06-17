// editor/src/hooks/useEntry.js

import { useState, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Fetch a single entry of any type by ID, with loading/error state.
 * Generic version of usePageEntry — works for pages, layouts, blocks.
 *
 * @param {string} type - Content type segment for the URL (e.g. 'layout', 'page')
 * @param {string} id   - Entry ID. Null/undefined → no fetch.
 * @returns {{ entry, setEntry, loading, error }}
 */
export function useEntry(type, id) {
  const api = useApi();
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) {
      setEntry(null);
      setLoading(false);
      return;
    }

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api(`/editor/entries/${type}/${id}`);
        setEntry(data.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [type, id]);

  return { entry, setEntry, loading, error };
}
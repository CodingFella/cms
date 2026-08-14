// editor/src/hooks/useEntry.js

import { useState, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Fetch a single entry of any type by ID, with loading/error state.
 * Works for pages, layouts, blocks.
 *
 * @param {string} type - Content type segment for the URL (e.g. 'layout', 'page')
 * @param {string} id   - Entry ID. Null/undefined → no fetch.
 * @returns {{ entry, setEntry, loading, error }}
 */
export function useEntry(type, id) {
  const api = useApi();
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState(null);

  // Reset when the target changes, during render rather than in an effect —
  // an effect would render the previous entry once under the new id first.
  const target = `${type}:${id}`;
  const [shownTarget, setShownTarget] = useState(target);
  if (target !== shownTarget) {
    setShownTarget(target);
    setEntry(null);
    setLoading(!!id);
    setError(null);
  }

  useEffect(() => {
    if (!id) return;

    let cancelled = false;
    async function load() {
      try {
        const data = await api(`/editor/entries/${type}/${id}`);
        if (!cancelled) setEntry(data.data);
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [type, id, api]);

  return { entry, setEntry, loading, error };
}

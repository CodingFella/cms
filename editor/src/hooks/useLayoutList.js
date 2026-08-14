// editor/src/hooks/useLayoutList.js

import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

/** Fetch the layout list. Pure — the callers own the state updates. */
async function fetchLayouts(api) {
  const data = await api('/editor/entries/layout');
  return data.data || [];
}

/**
 * Fetch all layout entries, with a refresh function for after mutations
 * (create, set-default, delete). For resolving a single page's layout blocks,
 * use usePageLayout instead.
 *
 * @returns {{ layouts, loading, error, refresh }}
 */
export function useLayoutList() {
  const api = useApi();

  const [layouts, setLayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initial fetch. `loading` already starts true, so there's nothing to flip
  // synchronously — every setState here happens after the request resolves.
  useEffect(() => {
    let cancelled = false;
    fetchLayouts(api)
      .then((data) => {
        if (cancelled) return;
        setLayouts(data);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  // Manual refresh after a mutation; shows the spinner again.
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setLayouts(await fetchLayouts(api));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  return { layouts, loading, error, refresh };
}

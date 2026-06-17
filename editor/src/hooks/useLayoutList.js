// editor/src/hooks/useLayoutList.js

import { useState, useEffect, useRef, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Fetch all layout entries, with a refresh function for after mutations
 * (create, set-default, delete). For resolving a single page's layout blocks,
 * use usePageLayout instead.
 *
 * @returns {{ layouts, loading, error, refresh }}
 */
export function useLayoutList() {
  const api = useApi();
  const apiRef = useRef(api);
  apiRef.current = api;

  const [layouts, setLayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRef.current('/editor/entries/layout');
      setLayouts(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { layouts, loading, error, refresh };
}
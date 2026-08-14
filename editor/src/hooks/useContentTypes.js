// editor/src/hooks/useContentTypes.js

import { useState, useEffect, useMemo } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Fetch all content types and expose lookup maps.
 *
 * Returns maps keyed by both content_type_id and name, so callers can
 * resolve a block entry's schema from its `content_type_id`, or look up
 * a type by its name (e.g. "hero").
 *
 * @returns {{ types, byId, byName, loading, error }}
 */
export function useContentTypes() {
  const api = useApi();
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api('/editor/types');
        setTypes(data.data || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [api]);

  // Build lookup maps
  // Build lookup maps (memoized so references stay stable across renders)
const { byId, byName } = useMemo(() => {
  const byId = {};
  const byName = {};
  for (const type of types) {
    byId[type.id] = type;
    byName[type.name] = type;
  }
  return { byId, byName };
}, [types]);

return { types, byId, byName, loading, error };
}
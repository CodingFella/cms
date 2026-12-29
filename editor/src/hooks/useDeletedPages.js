// editor/src/hooks/useDeletedPages.js

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Deleted pages and links, latest first, and a way to bring them back.
 *
 * @returns {{ items: Array|null, error: string|null, restoring: string|null,
 *   restore: (id: string) => Promise<Object|null> }} `items` is null until they
 *   have loaded; `restoring` is the id of the one being restored. restore()
 *   gives the entry, or null after a failure, which `error` tells about
 */
export function useDeletedPages() {
  const api = useApi();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [restoring, setRestoring] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api('/editor/deleted')
      .then(({ data }) => !cancelled && setItems(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [api]);

  const restore = useCallback(
    async (id) => {
      setRestoring(id);
      setError(null);
      try {
        const { data } = await api(`/editor/deleted/${id}/restore`, { method: 'POST' });
        return data;
      } catch (err) {
        setError(err.message);
        return null;
      } finally {
        setRestoring(null);
      }
    },
    [api],
  );

  return { items, error, restoring, restore };
}

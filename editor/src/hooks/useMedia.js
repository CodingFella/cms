// editor/src/hooks/useMedia.js

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * One image of the media library, with the pages and layouts that use it.
 *
 * @param {string} [id]
 * @returns {{ media: Object|null, error: string|null, loading: boolean,
 *   saveAlt: (alt: string) => Promise<Object>, remove: () => Promise<void> }}
 *   `media` is null until it has loaded, or if there is no `id`
 */
export function useMedia(id) {
  const api = useApi();
  // Kept with its id, so a result for the previous image is never shown.
  const [result, setResult] = useState({});

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    api(`/editor/media/${id}`)
      .then(({ data }) => {
        if (!cancelled) setResult({ id, media: data });
      })
      .catch((err) => {
        if (!cancelled) setResult({ id, error: err.message });
      });
    return () => {
      cancelled = true;
    };
  }, [api, id]);

  const saveAlt = useCallback(
    async (alt) => {
      const { data } = await api(`/editor/media/${id}`, { method: 'PATCH', body: { alt } });
      setResult((prev) => (prev.id === id ? { id, media: { ...prev.media, ...data } } : prev));
      return data;
    },
    [api, id],
  );

  const remove = useCallback(() => api(`/editor/media/${id}`, { method: 'DELETE' }), [api, id]);

  const current = id && result.id === id ? result : {};
  return {
    media: current.media ?? null,
    error: current.error ?? null,
    loading: !!id && !current.media && !current.error,
    saveAlt,
    remove,
  };
}

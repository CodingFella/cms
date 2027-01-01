// editor/src/hooks/useThumbnails.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Small versions of several images at once, such as those of a list's items.
 *
 * @param {string[]} ids
 * @param {Object[]} [known] - Images that are loaded already
 * @returns {Map<string, string>} Addresses by image ID, without images that are gone
 */
export function useThumbnails(ids, known = []) {
  const api = useApi();
  const [loaded, setLoaded] = useState(() => new Map());
  const thumbnails = new Map([...loaded, ...known.map(({ id, thumbnail }) => [id, thumbnail])]);
  const missing = [...new Set(ids)].filter((id) => !thumbnails.has(id)).join();

  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    api(`/editor/media?${new URLSearchParams({ ids: missing })}`)
      .then(({ data }) => {
        if (cancelled) return;
        const found = new Map(data.map(({ id, thumbnail }) => [id, thumbnail]));
        // Those that are gone too, or they would be asked for again.
        setLoaded((prev) => new Map([...prev, ...missing.split(',').map((id) => [id, found.get(id)])]));
      })
      .catch(() => {}); // the rows do without
    return () => {
      cancelled = true;
    };
  }, [api, missing]);

  return thumbnails;
}

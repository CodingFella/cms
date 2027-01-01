// editor/src/hooks/useRecords.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

export const PAGE_SIZE = 50;

/**
 * One page of the stories, people or policies that match some filters.
 *
 * @param {string}          type
 * @param {URLSearchParams} filters - search, below, status, source, page, and `term-` with
 *   the name of a field, such as term-topics
 * @param {boolean}         byName - By name instead of the newest first
 * @returns {{ items: Object[], total: number, loading: boolean, error: string|null }}
 *   While loading, `items` are still those of the previous filters
 */
export function useRecords(type, filters, byName) {
  const api = useApi();
  const query = new URLSearchParams(
    [...filters].map(([key, value]) => [key.startsWith('term-') ? 'term' : key, value]),
  );
  query.set('offset', (Math.max(1, Number(query.get('page')) || 1) - 1) * PAGE_SIZE);
  query.set('limit', PAGE_SIZE);
  query.delete('page');
  if (byName) query.set('sort', 'name');
  const url = `/editor/records/${type}?${query}`;

  const [loaded, setLoaded] = useState({ url: null, type, items: [], total: 0, error: null });
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { data, total } = await api(url);
        if (!cancelled) setLoaded({ url, type, items: data, total, error: null });
      } catch (err) {
        if (!cancelled) setLoaded({ url, type, items: [], total: 0, error: err.message });
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [api, url, type]);

  const { items, total, error } = loaded.type === type ? loaded : { items: [], total: 0 };
  return { items, total, error, loading: loaded.url !== url };
}

// editor/src/hooks/useLinkSearch.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

const SEARCH_DELAY = 200;

/**
 * Pages, stories and people to link to, or suggestions while `text` is empty.
 *
 * @param {string|null} text - Null for no search
 * @param {string} [pageId]  - The page that the link is on
 * @returns {{ pages: { id, label, url }[], loading: boolean, error: string|null }}
 *   While loading, `pages` are still those of the search before
 */
export function useLinkSearch(text, pageId) {
  const api = useApi();
  const [found, setFound] = useState({ text: null, pages: [], error: null });

  useEffect(() => {
    if (text === null) return;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        const query = text ? { search: text } : pageId ? { from: pageId } : {};
        let result;
        try {
          const { data } = await api(`/editor/links?${new URLSearchParams(query)}`);
          result = { text, pages: data, error: null };
        } catch (err) {
          result = { text, pages: [], error: err.message };
        }
        if (!cancelled) setFound(result);
      },
      text ? SEARCH_DELAY : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, text, pageId]);

  if (text === null) return { pages: [], loading: false, error: null };
  return { pages: found.pages, loading: found.text !== text, error: found.error };
}

// editor/src/hooks/useNewsStories.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

const SEARCH_DELAY = 300; // the news site answers each search itself

/**
 * The story of the news site at a link, or those that fit some words.
 *
 * @param {string} value - A link or words; nothing is asked while it is empty
 * @returns {{ stories: Object[], isLink: boolean, chosen: Object|null, loading: boolean, error: string|null }}
 *   stories: each { url, title, date, thumbnail, entryId }, the last one if it is here
 *   already. While loading, they are still those of before; chosen: the story at the link,
 *   if it can be added
 */
export function useNewsStories(value) {
  const api = useApi();
  const text = value.trim();
  const isLink = /^https?:\/\//i.test(text);
  const [found, setFound] = useState({ text: '', stories: [], error: null });
  // A result that was just chosen needs no other request.
  const known = isLink && found.stories.find(({ url }) => url === text);
  const isNew = !!text && !known && found.text !== text;

  useEffect(() => {
    if (!isNew) return;
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        let result;
        try {
          const { data } = await api(`/editor/news?${new URLSearchParams({ search: text })}`);
          result = { text, stories: data, error: null };
        } catch (err) {
          result = { text, stories: [], error: err.message };
        }
        if (!cancelled) setFound(result);
      },
      isLink ? 0 : SEARCH_DELAY,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, text, isNew, isLink]);

  let { stories } = found;
  if (!text) stories = [];
  else if (known) stories = [known];
  const only = isLink && !isNew ? stories[0] : null;
  return {
    stories,
    isLink,
    chosen: only && !only.entryId ? only : null,
    loading: isNew,
    error: text && !isNew && !known ? found.error : null,
  };
}

/**
 * Adds one of those stories below a page.
 * @returns {{ add, adding, error, clearError }} add(url, parentId) gives the new entry, or
 *   null if that failed; error says why
 */
export function useAddNewsStory() {
  const api = useApi();
  const [state, setState] = useState({ adding: false, error: null });

  async function add(url, parent) {
    setState({ adding: true, error: null });
    try {
      const { data } = await api('/editor/news', { method: 'POST', body: { url, parent } });
      setState({ adding: false, error: null });
      return data;
    } catch (err) {
      setState({ adding: false, error: err.message });
      return null;
    }
  }

  return { ...state, add, clearError: () => setState((prev) => ({ ...prev, error: null })) };
}

// editor/src/hooks/useEntryOptions.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

const SEARCH_DELAY = 200;

/**
 * Entries of a type to choose from, found by part of their title.
 *
 * @param {string}   type   - Content type name, such as 'page'
 * @param {string}   text   - What to find
 * @param {string[]} chosen - Ids whose titles are needed too
 * @returns {{ options: { id, label, path }[], labels: Map<string, string|null>,
 *   loading: boolean, error: string|null }} labels: of the chosen ones, once
 *   loaded; null for one that was deleted
 */
export function useEntryOptions(type, text, chosen) {
  const api = useApi();
  const [found, setFound] = useState({ text: null, options: [] });
  const { labels, error: labelsError, remember } = useEntryLabels(type, chosen);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(
      async () => {
        try {
          const { data } = await api(`/editor/options/${type}?${new URLSearchParams({ search: text })}`);
          if (!cancelled) setFound({ text, options: data });
        } catch (err) {
          if (!cancelled) setError(err.message);
        }
      },
      text ? SEARCH_DELAY : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, type, text]);

  return {
    options: found.options,
    labels,
    loading: found.text !== text,
    error: error || labelsError,
    remember,
  };
}

/**
 * The titles of entries.
 *
 * @param {string}   type - Content type name, such as 'page'
 * @param {string[]} ids
 * @returns {{ labels: Map<string, string|null>, error: string|null, remember: Function }}
 *   labels: once loaded; null for one that was deleted
 */
export function useEntryLabels(type, ids) {
  const api = useApi();
  const [labels, setLabels] = useState(() => new Map());
  const [error, setError] = useState(null);

  const missing = ids.filter((id) => !labels.has(id)).join(',');
  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    async function load() {
      const wanted = missing.split(',');
      try {
        const { data } = await api(
          `/editor/options/${type}?${new URLSearchParams(wanted.map((id) => ['id', id]))}`,
        );
        if (cancelled) return;
        const titles = new Map(data.map((entry) => [entry.id, entry.label]));
        setLabels((prev) => new Map([...prev, ...wanted.map((id) => [id, titles.get(id) ?? null])]));
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [api, type, missing]);

  return {
    labels,
    error,
    /** Its title is known from the options, so it needn't be loaded. */
    remember: ({ id, label }) => setLabels((prev) => new Map(prev).set(id, label)),
  };
}

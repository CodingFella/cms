// editor/src/hooks/useTypePreview.js

import { useEffect, useRef, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { templateOf, toSchema } from '@/utils/typeDraft';

const TYPING_PAUSE = 200; // ms

/**
 * A block of a content type, rendered by the server from what we send. It stores
 * nothing.
 *
 * @param {Object|null} type   - As last saved; null for a new one
 * @param {Object}      draft  - The type with its unsaved changes
 * @param {Object}      fields - What the block holds
 * @returns {{ html: string|null, blank: boolean, error: string|null }} With an error,
 *   `html` stays that of the last version that worked. `blank`: there is nothing to see
 */
export function useTypePreview(type, draft, fields) {
  const api = useApi();
  const [preview, setPreview] = useState({ html: null, blank: false });
  const [error, setError] = useState(null);

  const url = type ? `/editor/types/${type.name}/preview` : '/editor/types/preview';
  const version = type?.version; // a save compiles the CSS again
  const body = JSON.stringify({
    fields,
    draft: { schema: toSchema(draft), template: templateOf(draft), usedIn: draft.usedIn },
  });

  const pauseRef = useRef(0); // nobody is typing yet when it opens
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { data } = await api(url, { method: 'POST', body });
        if (cancelled) return;
        setPreview(data);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }
    const timer = setTimeout(() => {
      pauseRef.current = TYPING_PAUSE;
      load();
    }, pauseRef.current);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [api, url, version, body]);

  return { ...preview, error };
}

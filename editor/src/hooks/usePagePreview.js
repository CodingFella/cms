// editor/src/hooks/usePagePreview.js

import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '@/hooks/useApi';

const TYPING_PAUSE = 200; // ms

/**
 * The page rendered as visitors would see it, unsaved changes included. The
 * server renders it from what we send and stores nothing.
 *
 * @param {Object}   page        - The page entry; a new one renders again
 * @param {Object}   documentRef - Ref to the page document's { readDraft }
 * @param {Object}   [fieldsRef] - Ref to other unsaved fields, of a story or person
 * @returns {{ html: string|null, error: string|null, refresh: Function }}
 *   Call `refresh` after each edit; it waits for a pause in typing.
 */
export function usePagePreview(page, documentRef, fieldsRef) {
  const api = useApi();
  const [html, setHtml] = useState(null);
  const [error, setError] = useState(null);
  const timerRef = useRef(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      // No document yet while its blocks load: the server uses the saved page.
      const { data } = await api(`/preview/page/${page.id}`, {
        method: 'POST',
        body: { ...documentRef.current?.readDraft(), fields: fieldsRef?.current },
      });
      if (request !== requestRef.current) return; // a newer one is on its way
      setHtml(data.html);
      setError(null);
    } catch (err) {
      if (request === requestRef.current) setError(err.message);
    }
    // `page` itself, not its id: saving the title or layout must render again.
  }, [api, page, documentRef, fieldsRef]);

  const refresh = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(load, TYPING_PAUSE);
  }, [load]);

  useEffect(() => {
    load(); // nobody is typing yet, so no pause
    return () => {
      clearTimeout(timerRef.current);
      requestRef.current += 1; // drop any response still in flight
    };
  }, [load]);

  return { html, error, refresh };
}

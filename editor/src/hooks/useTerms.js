// editor/src/hooks/useTerms.js

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { inTreeOrder } from '@/utils/terms';

/**
 * The terms of one taxonomy.
 *
 * @param {string} name
 * @returns {{ taxonomy, terms, loading, error, add, change, merge, remove }}
 *   terms: in the order of the tree, see inTreeOrder. The last four are async,
 *   and throw what the server refuses: add(fields) and change(id, fields) with
 *   { name, parentId, description, pageId }, merge(id, intoId), remove(id)
 */
export function useTerms(name) {
  const api = useApi();
  const [loaded, setLoaded] = useState(null);
  const [error, setError] = useState(null);
  const url = `/editor/terms/${name}`;

  const refresh = useCallback(async () => {
    try {
      const { data, taxonomy } = await api(url);
      setLoaded({ name, taxonomy, terms: data });
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [api, url, name]);

  useEffect(() => {
    async function load() {
      await refresh();
    }
    load();
  }, [refresh]);

  async function send(path, method, body) {
    const answer = await api(url + path, { method, body });
    await refresh();
    return answer?.data;
  }

  // Not those of another taxonomy, while this one loads.
  const current = loaded?.name === name ? loaded : null;
  const terms = useMemo(() => inTreeOrder(current?.terms || []), [current]);

  return {
    taxonomy: current?.taxonomy,
    terms,
    loading: !current && !error,
    error,
    add: (fields) => send('', 'POST', fields),
    change: (id, fields) => send(`/${id}`, 'PUT', fields),
    merge: (id, into) => send(`/${id}/merge`, 'POST', { into }),
    remove: (id) => send(`/${id}`, 'DELETE'),
  };
}

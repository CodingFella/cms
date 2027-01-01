// editor/src/hooks/useTypeList.js

import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Content types for the sidebar and the type editor.
 *
 * @returns {{ types: Array, editable: boolean, newsSite: string|null, loading: boolean, error: string|null, refresh: Function }}
 *   editable: whether this user can change types on this server; newsSite: the name of
 *   the site that stories can be added from
 */
export function useTypeList() {
  const api = useApi();
  const [state, setState] = useState({ types: [], editable: false, newsSite: null, loading: true, error: null });

  const refresh = useCallback(async () => {
    try {
      const { data, editable, newsSite } = await api('/editor/types');
      setState({ types: data || [], editable: !!editable, newsSite: newsSite || null, loading: false, error: null });
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: err.message }));
    }
  }, [api]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}

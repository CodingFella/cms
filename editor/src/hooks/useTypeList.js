// editor/src/hooks/useTypeList.js

import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Content types for the sidebar and the type editor.
 *
 * @returns {{ types: Array, editable: boolean, loading: boolean, error: string|null, refresh: Function }}
 *   editable: whether this user can change types on this server
 */
export function useTypeList() {
  const api = useApi();
  const [state, setState] = useState({ types: [], editable: false, loading: true, error: null });

  const refresh = useCallback(async () => {
    try {
      const { data, editable } = await api('/editor/types');
      setState({ types: data || [], editable: !!editable, loading: false, error: null });
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false, error: err.message }));
    }
  }, [api]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh };
}

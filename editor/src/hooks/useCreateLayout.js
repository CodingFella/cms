// editor/src/hooks/useCreateLayout.js

import { useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';

/**
 * Create an empty layout and open it.
 * @param {Function} onCreated - awaited before navigating (refresh the list)
 */
export function useCreateLayout(onCreated) {
  const api = useApi();
  const navigate = useNavigate();

  return async function createLayout() {
    try {
      const data = await api('/editor/entries/layout', {
        method: 'POST',
        body: {
          fields: { name: 'New layout', isDefault: false, composition: [] },
        },
      });
      await onCreated?.();
      navigate(`/layouts/${data.data.id}`);
    } catch (err) {
      console.error('Create layout failed:', err);
    }
  };
}

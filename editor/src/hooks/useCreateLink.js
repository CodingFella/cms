// editor/src/hooks/useCreateLink.js

import { useApi } from '@/hooks/useApi';

/**
 * Add an empty link to the page tree, last below a page.
 * @param {Function} onCreated - Awaited, to refresh the tree
 * @returns {(parentId: string) => Promise<string>} The link's id
 */
export function useCreateLink(onCreated) {
  const api = useApi();

  return async function createLink(parentId) {
    const { data } = await api('/editor/entries/link', {
      method: 'POST',
      body: { fields: { label: 'New link', url: '', parent: parentId } },
    });
    await onCreated?.();
    return data.id;
  };
}

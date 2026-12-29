// editor/src/hooks/useCreateTreeEntry.js

import { useState } from 'react';
import slugify from 'slugify';
import { useApi } from '@/hooks/useApi';

/** The screen for a new page or link, last below a page or on the top level. */
export const newEntryUrl = (parentId) =>
  parentId ? `/pages/new?parent=${encodeURIComponent(parentId)}` : '/pages/new';

/** The URL a new page will get. Mirrors createEntry in server/src/models/entries.js. */
export const newPagePath = (title, parent) =>
  `${parent?.path || ''}/${slugify(title, { lower: true, strict: true })}`;

/**
 * Create a page or link in the page tree.
 * @param {Function} onCreated - Awaited, to refresh the tree
 * @returns {{ create, creating, error, clearError }} create(kind, fields, parentId),
 *   with the kind 'page' or 'link', gives the new entry, or null if the server
 *   refused it; error says why
 */
export function useCreateTreeEntry(onCreated) {
  const api = useApi();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  async function create(kind, fields, parentId) {
    setCreating(true);
    setError(null);
    try {
      const { data } = await api(`/editor/entries/${kind}`, {
        method: 'POST',
        body: { fields: { ...fields, ...(parentId && { parent: parentId }) } },
      });
      await onCreated?.();
      return data;
    } catch (err) {
      setError(Object.values(err.fields || {})[0] || err.message);
      return null;
    } finally {
      setCreating(false);
    }
  }

  return { create, creating, error, clearError: () => setError(null) };
}

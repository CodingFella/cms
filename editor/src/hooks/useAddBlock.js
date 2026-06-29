// editor/src/hooks/useAddBlock.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Encapsulates adding a block to an entry's composition:
 *   1. Create a new block entry of the chosen type
 *   2. Append { blockId, span } as a new row to the entry's composition field
 *   3. Save the entry
 *
 * Generic over pages (field 'body') and layouts (field 'composition').
 *
 * @param {Object}   entry           - The current entry (page or layout)
 * @param {Object}   opts
 * @param {string}   opts.type       - Content type segment for URLs (e.g. 'page', 'layout')
 * @param {string}   opts.field      - Composition field name ('body' | 'composition')
 * @param {Function} opts.onSaved    - (updatedEntry) => void, to refresh entry state
 * @returns {{ addBlock, adding }}
 */
export function useAddBlock(entry, { type, field, onSaved }) {
  const api = useApi();
  const [adding, setAdding] = useState(false);

  async function addBlock(typeName) {
    setAdding(true);
    try {
      // 1. Create the new block entry (empty fields)
      const created = await api(`/editor/entries/${typeName}`, {
        method: 'POST',
        body: { fields: {}, parentId: entry.id },
      });
      const newBlockId = created.data.id;

      // 2. Append a new full-width row to the composition
      const current = entry.fields?.[field] || [];
      const updatedRows = [
        ...current,
        { row: [{ blockId: newBlockId, span: 12 }] },
      ];

      // 3. Save the entry with the updated composition
      const updated = await api(`/editor/entries/${type}/${entry.id}`, {
        method: 'PUT',
        body: { fields: { ...entry.fields, [field]: updatedRows } },
      });

      onSaved?.(updated.data);
      return created.data;
    } catch (err) {
      console.error('Add block failed:', err);
      throw err;
    } finally {
      setAdding(false);
    }
  }

  return { addBlock, adding };
}

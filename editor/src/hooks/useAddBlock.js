// editor/src/hooks/useAddBlock.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Encapsulates adding a block to a page's composition:
 *   1. Create a new block entry of the chosen type
 *   2. Append { blockId, span } as a new row to the page's body
 *   3. Save the page entry
 *
 * @param {Object}   page       - The current page entry
 * @param {Function} onPageSaved - (updatedPage) => void, to refresh page state
 * @returns {{ addBlock, adding }}
 */
export function useAddBlock(page, onPageSaved) {
  const api = useApi();
  const [adding, setAdding] = useState(false);

  async function addBlock(typeName) {
    setAdding(true);
    try {
      // 1. Create the new block entry (empty fields)
      const created = await api(`/editor/entries/${typeName}`, {
        method: 'POST',
        body: { fields: {}, parentId: page.id },
      });
      const newBlockId = created.data.id;

      // 2. Append a new full-width row to the page body
      const currentBody = page.fields?.body || [];
      const newBody = [
        ...currentBody,
        { row: [{ blockId: newBlockId, span: 12 }] },
      ];

      // 3. Save the page with the updated composition
      const updatedPage = await api(`/editor/entries/page/${page.id}`, {
        method: 'PUT',
        body: { fields: { ...page.fields, body: newBody } },
      });

      onPageSaved?.(updatedPage.data);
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

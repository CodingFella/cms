// editor/src/hooks/useLayout.js

import { useState, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Resolve a page's layout: fetch the layout entry, resolve its composition
 * blocks, and split them around the slot position (where the page body inserts).
 *
 * slotPosition comes from the layout schema's composition field definition.
 * Rows before that index render above the page body; rows at/after render below.
 *
 * @param {Object} page - The page entry (uses fields.layout = layout entry ID)
 * @param {Object} byId - Content types keyed by content_type_id (from useContentTypes)
 * @returns {{ beforeSlot, afterSlot, layout, loading, error }}
 */
export function useLayout(page, byId) {
  const api = useApi();
  const [beforeSlot, setBeforeSlot] = useState([]);
  const [afterSlot, setAfterSlot] = useState([]);
  const [layout, setLayout] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const layoutId = page?.fields?.layout;
    if (!layoutId) {
      setBeforeSlot([]);
      setAfterSlot([]);
      setLayout(null);
      return;
    }

    async function resolve() {
      setLoading(true);
      setError(null);
      try {
        // 1. Fetch the layout entry
        const layoutRes = await api(`/editor/entries/layout/${layoutId}`);
        const layoutEntry = layoutRes.data;
        setLayout(layoutEntry);

        // 2. Read slotPosition from the layout's schema; default to end
        const schema = byId?.[layoutEntry.content_type_id]?.schema;
        const composition = layoutEntry.fields?.composition || [];
        const slotPosition =
          schema?.fields?.composition?.slotPosition ?? composition.length;

        // 3. Split composition rows around the slot index
        const beforeRows = composition.slice(0, slotPosition);
        const afterRows = composition.slice(slotPosition);

        // Flatten rows → cells
        function flatten(rows) {
          const cells = [];
          for (const row of rows) {
            for (const cell of row.row || []) {
              cells.push({ blockId: cell.blockId, span: cell.span });
            }
          }
          return cells;
        }

        // 4. Resolve each block entry
        async function resolveBlocks(cells) {
          return Promise.all(
            cells.map(async (cell) => {
              const data = await api(`/editor/entries/block/${cell.blockId}`);
              return { id: cell.blockId, span: cell.span, entry: data.data };
            }),
          );
        }

        const [resolvedBefore, resolvedAfter] = await Promise.all([
          resolveBlocks(flatten(beforeRows)),
          resolveBlocks(flatten(afterRows)),
        ]);

        setBeforeSlot(resolvedBefore);
        setAfterSlot(resolvedAfter);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    resolve();
  }, [page, byId]);

  return { beforeSlot, afterSlot, layout, loading, error };
}
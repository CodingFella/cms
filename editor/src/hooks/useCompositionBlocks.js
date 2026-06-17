// editor/src/hooks/useCompositionBlocks.js

import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Resolve composition rows ([{ row: [{ blockId, span }] }]) into full block
 * entries. Generic over pages (fields.body) and layouts (fields.composition).
 *
 * @param {Array} rows - Composition rows. Pass entry.fields.body or
 *                       entry.fields.composition. A stable reference is assumed
 *                       (comes from a useState-held entry), so the effect doesn't loop.
 * @returns {{ blocks, updateBlock, loading, error }}
 *          blocks: [{ id, span, entry }]
 */
export function useCompositionBlocks(rows) {
  const api = useApi();
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!rows || rows.length === 0) {
      setBlocks([]);
      return;
    }

    const cells = [];
    for (const row of rows) {
      for (const cell of row.row || []) {
        cells.push({ blockId: cell.blockId, span: cell.span });
      }
    }

    async function resolve() {
      setLoading(true);
      setError(null);
      try {
        const resolved = await Promise.all(
          cells.map(async (cell) => {
            const data = await api(`/editor/entries/block/${cell.blockId}`);
            return { id: cell.blockId, span: cell.span, entry: data.data };
          }),
        );
        setBlocks(resolved);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    resolve();
  }, [rows]);

  const updateBlock = useCallback((id, entry) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, entry } : b)));
  }, []);

  return { blocks, updateBlock, loading, error };
}
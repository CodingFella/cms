// editor/src/hooks/usePageBlocks.js

import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Resolve a page's body composition into full block entries.
 *
 * Body shape: [{ row: [{ blockId, span }] }].
 *
 * @param {Object} page - The page entry (with fields.body)
 * @returns {{ blocks, updateBlock, loading, error }}
 *          blocks: [{ id, span, entry }]
 *          updateBlock(id, entry): replace one block's resolved entry
 */
export function usePageBlocks(page) {
  const api = useApi();
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const body = page?.fields?.body;
    if (!body || body.length === 0) {
      setBlocks([]);
      return;
    }

    const cells = [];
    for (const row of body) {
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
  }, [page]);

  // Replace one block's resolved entry (e.g. after a per-block save), so the
  // shared block state stays current for status/approval checks.
  const updateBlock = useCallback((id, entry) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, entry } : b)),
    );
  }, []);

  return { blocks, updateBlock, loading, error };
}
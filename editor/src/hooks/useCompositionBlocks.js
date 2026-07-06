// editor/src/hooks/useCompositionBlocks.js

import { useState, useEffect, useCallback, useRef } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Resolve composition rows ([{ row: [{ blockId, span }] }]) into full block
 * entries. Generic over pages (fields.body) and layouts (fields.composition).
 *
 * Resolved entries are cached by blockId, so a reorder (same ids, new order)
 * rebuilds the list synchronously without refetching. That matters because a
 * refetch flips `loading`, which unmounts the list and loses each card's local
 * UI state (e.g. expanded/collapsed).
 *
 * @param {Array} rows - Composition rows. Pass entry.fields.body or
 *                       entry.fields.composition. A stable reference is assumed
 *                       (comes from a useState-held entry), so the effect doesn't loop.
 * @returns {{ blocks, updateBlock, refreshBlocks, loading, error }}
 *          blocks: [{ id, span, entry }]
 */
export function useCompositionBlocks(rows) {
  const api = useApi();
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // blockId -> resolved entry. Lets reorders reuse already-fetched entries.
  const cache = useRef(new Map());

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

    const build = () =>
      cells.map((cell) => ({
        id: cell.blockId,
        span: cell.span,
        entry: cache.current.get(cell.blockId),
      }));

    // Only fetch ids we haven't resolved yet. A pure reorder fetches nothing.
    const missing = cells.filter((c) => !cache.current.has(c.blockId));
    if (missing.length === 0) {
      setBlocks(build());
      return;
    }

    let cancelled = false;
    async function resolve() {
      setLoading(true);
      setError(null);
      try {
        await Promise.all(
          missing.map(async (cell) => {
            const data = await api(`/editor/entries/block/${cell.blockId}`);
            cache.current.set(cell.blockId, data.data);
          }),
        );
        if (!cancelled) setBlocks(build());
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    resolve();
    return () => {
      cancelled = true;
    };
  }, [rows]);

  const updateBlock = useCallback((id, entry) => {
    cache.current.set(id, entry);
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, entry } : b)));
  }, []);

  // Refetch all resolved blocks in place — used after a page/layout-wide
  // approve, which changes child statuses server-side. Doesn't flip `loading`,
  // so the list stays mounted and card UI state survives.
  const refreshBlocks = useCallback(async () => {
    const ids = [...cache.current.keys()];
    if (ids.length === 0) return;
    await Promise.all(
      ids.map(async (id) => {
        const data = await api(`/editor/entries/block/${id}`);
        cache.current.set(id, data.data);
      }),
    );
    setBlocks((prev) =>
      prev.map((b) => ({ ...b, entry: cache.current.get(b.id) })),
    );
  }, [api]);

  return { blocks, updateBlock, refreshBlocks, loading, error };
}

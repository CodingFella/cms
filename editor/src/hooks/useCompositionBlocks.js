// editor/src/hooks/useCompositionBlocks.js

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useApi } from '@/hooks/useApi';

/** Flatten composition rows into ordered cells. */
function cellsOf(rows) {
  return (rows || []).flatMap((row) =>
    (row.row || []).map(({ blockId, span }) => ({ blockId, span })),
  );
}

/** Copy `cache` with the [id, entry] pairs in `resolved` applied. */
function merge(cache, resolved) {
  const next = new Map(cache);
  for (const [id, entry] of resolved) next.set(id, entry);
  return next;
}

/**
 * Resolve composition rows ([{ row: [{ blockId, span }] }]) into full block
 * entries. Generic over pages (fields.body) and layouts (fields.composition).
 *
 * Resolved entries are cached by blockId and `blocks` is DERIVED from that
 * cache, so a reorder (same ids, new order) rebuilds the list without
 * refetching — a refetch would flip `loading`, unmounting the list and losing
 * each card's local UI state (e.g. expanded/collapsed). The cache is state
 * rather than a ref precisely so the derivation re-runs when a fetch fills it.
 *
 * CONTRACT: `blocks` is only complete while `loading` is false. It mirrors the
 * composition one-for-one (callers pair it with the rows by index), so an entry
 * that hasn't been fetched yet is present with `entry: undefined` and a failed
 * one with `entry: null`. Gate on `loading` before rendering, and don't assume
 * `block.entry` exists — see CompositionCanvas.
 *
 * @param {Array} rows - Composition rows. Pass entry.fields.body or
 *                       entry.fields.composition. A stable reference is assumed
 *                       (comes from a useState-held entry), so the effect doesn't loop.
 * @returns {{ blocks, updateBlock, refreshBlocks, loading, error }}
 *          blocks: [{ id, span, entry }]
 */
export function useCompositionBlocks(rows) {
  const api = useApi();
  const [error, setError] = useState(null);
  /** blockId -> resolved entry. Replaced (not mutated) so renders see changes. */
  const [cache, setCache] = useState(() => new Map());
  /** blockIds whose fetch failed — tracked so `loading` can't hang on them. */
  const [failed, setFailed] = useState(() => new Set());

  // Flatten the rows into ordered cells.
  const cells = useMemo(() => cellsOf(rows), [rows]);

  // Ids still to fetch. A pure reorder leaves this empty, so no fetch and no
  // `loading` flip. Deriving `loading` from it (rather than setting it in the
  // effect) means a block added to the composition counts as loading on the
  // very first render — before that, callers briefly saw an unresolved block
  // and crashed on `block.entry.content_type_id`.
  const pending = useMemo(
    () => cells.filter((c) => !cache.has(c.blockId) && !failed.has(c.blockId)),
    [cells, cache, failed],
  );
  const loading = pending.length > 0;

  const blocks = useMemo(
    () =>
      cells.map((cell) => ({
        id: cell.blockId,
        span: cell.span,
        entry: cache.get(cell.blockId) ?? (failed.has(cell.blockId) ? null : undefined),
      })),
    [cells, cache, failed],
  );

  useEffect(() => {
    if (pending.length === 0) return;

    let cancelled = false;
    async function resolve() {
      try {
        const resolved = await Promise.all(
          pending.map(async (cell) => {
            const data = await api(`/editor/entries/block/${cell.blockId}`);
            return [cell.blockId, data.data];
          }),
        );
        if (cancelled) return;
        setCache((prev) => merge(prev, resolved));
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err.message);
        // Give up on this batch so `loading` clears; the cards render as
        // unavailable rather than spinning forever.
        setFailed((prev) => new Set([...prev, ...pending.map((c) => c.blockId)]));
      }
    }
    resolve();
    return () => {
      cancelled = true;
    };
  }, [pending, api]);

  const updateBlock = useCallback((id, entry) => {
    setCache((prev) => new Map(prev).set(id, entry));
  }, []);

  // Refetch the blocks currently in the composition, in place — used after a
  // page/layout-wide approve, which changes child statuses server-side. Doesn't
  // flip `loading` (the ids stay cached), so the list stays mounted and card UI
  // state survives.
  // Takes the rows to refresh, since a caller that has just saved holds a newer
  // composition than this hook has rendered with.
  const refreshBlocks = useCallback(async (latestRows) => {
    const cells = cellsOf(latestRows);
    const resolved = await Promise.all(
      cells.map(async ({ blockId }) => {
        const data = await api(`/editor/entries/block/${blockId}`);
        return [blockId, data.data];
      }),
    );
    setCache((prev) => merge(prev, resolved));
  }, [api]);

  return { blocks, updateBlock, refreshBlocks, loading, error };
}

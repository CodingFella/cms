// editor/src/hooks/useLayout.js

import { useState, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';
import { resolveBlocks } from '@/utils/resolveBlocks';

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

    async function resolve() {
      setLoading(true);
      setError(null);
      try {
        // 1. Fetch the layout entry — the page's explicit layout, or the
        // default layout when none is set (mirrors the server's resolveLayout).
        // ponytail: no parent-chain inheritance here yet; add when the editor
        // needs to match resolveLayout step 2.
        let layoutEntry = null;
        if (layoutId) {
          const layoutRes = await api(`/editor/entries/layout/${layoutId}`);
          layoutEntry = layoutRes.data;
        } else {
          const listRes = await api('/editor/entries/layout');
          layoutEntry =
            (listRes.data || []).find((l) => l.fields?.isDefault) || null;
        }
        setLayout(layoutEntry);
        if (!layoutEntry) {
          setBeforeSlot([]);
          setAfterSlot([]);
          return;
        }

        // 2. Read slotPosition: per-layout field first, then schema, then end.
        const schema = byId?.[layoutEntry.content_type_id]?.schema;
        const composition = layoutEntry.fields?.composition || [];
        const slotPosition =
          layoutEntry.fields?.slotPosition ??
          schema?.fields?.composition?.slotPosition ??
          composition.length;

        // 3. Split composition rows around the slot index
        const beforeRows = composition.slice(0, slotPosition);
        const afterRows = composition.slice(slotPosition);

        // 4. Resolve each block entry
        const [resolvedBefore, resolvedAfter] = await Promise.all([
          resolveBlocks(api, beforeRows),
          resolveBlocks(api, afterRows),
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
    // Depend on the layout ID, not the whole `page`. Editing/reordering the
    // page body produces a new `page` object but the same layout — re-running
    // here would flip `loading`, unmount CompositionCanvas (losing in-flight UI
    // like the drag's scroll-into-view/flash) and refetch the layout for nothing.
  }, [page?.fields?.layout, byId, api]);

  return { beforeSlot, afterSlot, layout, loading, error };
}
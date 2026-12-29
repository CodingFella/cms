// editor/src/hooks/usePageTree.js

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useApi } from '@/hooks/useApi';

function buildTree(entries) {
  const map = {};
  const roots = [];

  for (const entry of entries) {
    map[entry.id] = { ...entry, children: [] };
  }

  for (const entry of entries) {
    if (entry.parent_id && map[entry.parent_id]) {
      map[entry.parent_id].children.push(map[entry.id]);
    } else {
      roots.push(map[entry.id]);
    }
  }

  return { roots, map };
}

/** The tree also holds links to other places. They have no page of their own. */
export const isLink = (entry) => entry.entry_type === 'link';

/** What the tree calls a page or link. */
export const treeLabel = ({ entry_type: type, fields }) =>
  (type === 'link' ? fields?.label : fields?.title) || 'Untitled';

/** The editor's address for a page, link, story or person. */
export const treeUrl = (entry) =>
  entry.collection
    ? `/records/${entry.collection}/${entry.id}`
    : `/${isLink(entry) ? 'links' : 'pages'}/${entry.id}`;

/**
 * A page and its ancestors, root first. Empty when the page isn't in the map.
 * @param {string} id
 * @param {Object} pageMap - pages keyed by id
 */
export function getPagePath(id, pageMap) {
  const path = [];
  for (let page = pageMap[id]; page; page = pageMap[page.parent_id]) {
    path.unshift(page);
  }
  return path;
}

/** How many pages are anywhere below a page of the tree, with stories and people. */
export function countBelow(page) {
  return (page?.children || [])
    .filter((child) => !isLink(child))
    .reduce((n, child) => n + 1 + countBelow(child), page?.records_below || 0);
}

/** The pages and links with the same parent as this one, itself included. */
export function getSiblings(id, pageMap) {
  const entry = pageMap[id];
  if (!entry) return [];
  const parent = pageMap[entry.parent_id];
  return parent ? parent.children : Object.values(pageMap).filter((e) => !pageMap[e.parent_id]);
}

/**
 * Fetch every page and link as a tree, with a refresh function for after
 * mutations. Which page is open lives in the URL, not here.
 *
 * @returns {{ roots, pageMap, refresh, reorder, orderCount }} reorder(ids) puts
 *   the children of one page in that order, on the live site too; orderCount goes
 *   up after each time it did
 */
export function usePageTree() {
  const api = useApi();
  const [entries, setEntries] = useState([]);
  const [orderCount, setOrderCount] = useState(0);
  const tree = useMemo(() => buildTree(entries), [entries]);

  const refresh = useCallback(async () => {
    try {
      const data = await api('/editor/tree');
      if (data?.data) setEntries(data.data);
    } catch (err) {
      console.error('Failed to load pages:', err);
    }
  }, [api]);

  const reorder = useCallback(
    async (ids) => {
      const moved = ids.map((id) => entries.find((entry) => entry.id === id));
      // Shown at once. Only the order among siblings matters, so the rest can
      // come first.
      setEntries([...entries.filter((entry) => !ids.includes(entry.id)), ...moved]);
      try {
        await api('/editor/tree/order', {
          method: 'PUT',
          body: { parentId: moved[0].parent_id, ids },
        });
        setOrderCount((n) => n + 1);
      } catch (err) {
        // ponytail: native alert, like useDeleteEntry; swap when a toast exists
        window.alert(err.message);
      }
      await refresh();
    },
    [api, entries, refresh],
  );

  useEffect(() => {
    // Wrapped so the state update is visibly async to the effects lint rule.
    async function load() {
      await refresh();
    }
    load();
  }, [refresh]);

  return { roots: tree.roots, pageMap: tree.map, refresh, reorder, orderCount };
}

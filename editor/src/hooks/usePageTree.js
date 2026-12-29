// editor/src/hooks/usePageTree.js

import { useState, useEffect, useCallback } from 'react';
import { useApi } from '@/hooks/useApi';

function buildTree(pages) {
  const map = {};
  const roots = [];

  for (const page of pages) {
    map[page.id] = { ...page, children: [] };
  }

  for (const page of pages) {
    if (page.parent_id && map[page.parent_id]) {
      map[page.parent_id].children.push(map[page.id]);
    } else {
      roots.push(map[page.id]);
    }
  }

  return { roots, map };
}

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

/** How many pages are anywhere below a page of the tree. */
export function countBelow(page) {
  return (page?.children || []).reduce((n, child) => n + 1 + countBelow(child), 0);
}

/**
 * Fetch every page as a tree, with a refresh function for after mutations.
 * Which page is open lives in the URL, not here.
 *
 * @returns {{ roots, pageMap, refresh }}
 */
export function usePageTree() {
  const api = useApi();
  const [tree, setTree] = useState({ roots: [], map: {} });

  const refresh = useCallback(async () => {
    try {
      const data = await api('/editor/entries/page');
      if (data?.data) setTree(buildTree(data.data));
    } catch (err) {
      console.error('Failed to load pages:', err);
    }
  }, [api]);

  useEffect(() => {
    // Wrapped so the state update is visibly async to the effects lint rule.
    async function load() {
      await refresh();
    }
    load();
  }, [refresh]);

  return { roots: tree.roots, pageMap: tree.map, refresh };
}

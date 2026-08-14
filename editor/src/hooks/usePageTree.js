// editor/src/hooks/usePageTree.js

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useParams } from 'react-router-dom';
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

export function usePageTree() {
  const api = useApi();
  const navigate = useNavigate();
  const { id } = useParams();

  const [roots, setRoots] = useState([]);
  const [pageMap, setPageMap] = useState({});

  useEffect(() => {
    async function load() {
      try {
        const data = await api('/editor/entries/page');
        if (data?.data) {
          const { roots, map } = buildTree(data.data);
          setRoots(roots);
          setPageMap(map);
        }
      } catch (err) {
        console.error('Failed to load pages:', err);
      }
    }
    load();
  }, [api]);

  const navigateToPage = useCallback(
    (page) => navigate(`/pages/${page.id}`),
    [navigate],
  );

  const navigateToRoot = useCallback(() => navigate('/pages'), [navigate]);

  // The whole view derives from the URL + the loaded tree — no selection state.
  const openPage = id ? pageMap[id] : null; // page open in the editor
  // The page whose children fill the column. A page with children drills into
  // itself; a leaf stays at its parent's level (showing its siblings).
  const columnParent = openPage
    ? openPage.children?.length > 0
      ? openPage
      : openPage.parent_id
        ? pageMap[openPage.parent_id]
        : null
    : null;
  const items = columnParent ? columnParent.children : roots;
  // One level up from the current section (null at root → "Pages").
  const headerParent = columnParent?.parent_id
    ? pageMap[columnParent.parent_id]
    : null;

  // Back arrow: up one level from the current column.
  const goUp = useCallback(() => {
    if (!columnParent) return;
    const parent = columnParent.parent_id
      ? pageMap[columnParent.parent_id]
      : null;
    parent ? navigateToPage(parent) : navigateToRoot();
  }, [columnParent, pageMap, navigateToPage, navigateToRoot]);

  return {
    pageMap,
    selectedPage: openPage,
    items,
    headerPage: columnParent,
    headerParent,
    navigateToPage,
    navigateToRoot,
    goUp,
  };
}

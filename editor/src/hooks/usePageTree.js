// editor/src/hooks/usePageTree.js

import { useState, useEffect, useCallback, useRef } from 'react';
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
  const [leftItems, setLeftItems] = useState([]);
  const [rightItems, setRightItems] = useState([]);
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [selectedRight, setSelectedRight] = useState(null);

  const didRestore = useRef(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await api('/editor/entries/page');
        if (data?.data) {
          const { roots, map } = buildTree(data.data);
          setRoots(roots);
          setPageMap(map);
          // Don't set leftItems here — let the restore effect or default handle it
        }
      } catch (err) {
        console.error('Failed to load pages:', err);
      }
    }
    load();
  }, []);

  // Restore column view from the URL — ONCE, after the tree loads.
  // Subsequent navigation is driven by clicks, which manage columns themselves.
  useEffect(() => {
    if (didRestore.current) return;
    if (Object.keys(pageMap).length === 0) return;

    // No page in URL → show roots
    if (!id) {
      setLeftItems(roots);
      didRestore.current = true;
      return;
    }

    const page = pageMap[id];
    if (!page) return;

    const parent = page.parent_id ? pageMap[page.parent_id] : null;
    const siblings = parent ? parent.children : roots;

    setLeftItems(siblings);
    setSelectedLeft(page);
    setSelectedRight(null);
    setRightItems(page.children?.length > 0 ? page.children : []);

    didRestore.current = true;
  }, [id, pageMap, roots]);

  const handleLeftClick = useCallback(
    (page) => {
      const hasChildren = page.children?.length > 0;
      const alreadySelected = selectedLeft?.id === page.id;

      if (alreadySelected && hasChildren) {
        // Re-clicking a selected parent toggles its right column:
        // first re-click reveals the children, the next hides them again.
        setRightItems((cur) => (cur.length > 0 ? [] : page.children));
        setSelectedRight(null);
      } else {
        // First click just selects; the right column stays hidden until re-click.
        setSelectedLeft(page);
        setSelectedRight(null);
        setRightItems([]);
      }
      navigate(`/pages/${page.id}`);
    },
    [navigate, selectedLeft],
  );

  const handleRightClick = useCallback(
    (page) => {
      if (page.children?.length > 0) {
        setRightItems((currentRight) => {
          setLeftItems([...currentRight]);
          return page.children;
        });
        setSelectedLeft(page);
        setSelectedRight(null);
      } else {
        setSelectedRight(page);
      }
      navigate(`/pages/${page.id}`);
    },
    [navigate],
  );

  const navigateToPage = useCallback(
    (page) => {
      const parent = page.parent_id ? pageMap[page.parent_id] : null;
      const siblings = parent ? parent.children : roots;

      setLeftItems(siblings);
      setSelectedLeft(page);
      setSelectedRight(null);
      setRightItems(page.children?.length > 0 ? page.children : []);
      navigate(`/pages/${page.id}`);
    },
    [navigate, pageMap, roots],
  );

  const navigateToRoot = useCallback(() => {
    setLeftItems(roots);
    setSelectedLeft(null);
    setSelectedRight(null);
    setRightItems([]);
    navigate('/pages');
  }, [navigate, roots]);

  // Currently selected page (whichever was clicked last)
  const selectedPage = selectedRight || selectedLeft;

  return {
    pageMap,
    selectedPage,
    leftItems,
    rightItems,
    selectedLeft,
    selectedRight,
    handleLeftClick,
    handleRightClick,
    navigateToPage,
    navigateToRoot,
  };
}

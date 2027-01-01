// editor/src/hooks/usePageSidebar.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * What a page's sidebar shows, worked out by the server, because that depends on
 * its layout and the pages above it. Loads again whenever the page is saved.
 *
 * @param {Object} [page]  - The page entry; none loads nothing
 * @param {number} [orderCount] - From usePageTree; a new order changes the menu
 * @returns {{ sidebar: Object|null, error: string|null }} sidebar:
 *   - type: 'menu' | 'content' | 'none'
 *   - hasColumn: whether the page has a column for it beside its content
 *   - layout: { id, name, sidebarType, hasBlocks }, or null
 *   - parent: { id, title }, or null on the top level
 *   - menu: { label, items: [{ id, label, current, items? }] }, or null
 *   - breadcrumbs: whether the page has them; null for the home page, which can't
 *   - showTitle: whether its title is at the top; null for a story or person
 *   - banner: the page { id, title } above whose section banner it shows, or null
 *   - parts: [{ page: { id, title }, blocks }], the page itself last
 */
export function usePageSidebar(page, orderCount) {
  const api = useApi();
  const [loaded, setLoaded] = useState({ id: null, sidebar: null, error: null });

  useEffect(() => {
    if (!page) return;
    let current = true;
    async function load() {
      try {
        const { data } = await api(`/editor/pages/${page.id}/sidebar`);
        if (current) setLoaded({ id: page.id, sidebar: data, error: null });
      } catch (err) {
        if (current) setLoaded({ id: page.id, sidebar: null, error: err.message });
      }
    }
    load();
    return () => {
      current = false;
    };
  }, [api, page, orderCount]);

  // While another page loads, what is here is about the previous one.
  return loaded.id === page?.id ? loaded : { sidebar: null, error: null };
}

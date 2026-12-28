// editor/src/components/nav/PageTree.jsx

import { useState } from 'react';
import { getPagePath } from '@/hooks/usePageTree';
import NavItem from './NavItem';

/**
 * PageTree - every page, nested. The branch holding the open page is expanded
 * by default; toggling a page by hand overrides that.
 */
export default function PageTree({ pages, pageMap, selectedId }) {
  const [toggled, setToggled] = useState({});
  const openBranch = new Set(getPagePath(selectedId, pageMap).map((p) => p.id));

  function renderPage(page, depth) {
    const hasChildren = page.children.length > 0;
    const expanded = hasChildren && (toggled[page.id] ?? openBranch.has(page.id));
    return (
      <li key={page.id}>
        <NavItem
          to={`/pages/${page.id}`}
          entry={page}
          label={page.fields?.title || 'Untitled'}
          selected={page.id === selectedId}
          depth={depth}
          expanded={expanded}
          onToggle={
            hasChildren
              ? () => setToggled((prev) => ({ ...prev, [page.id]: !expanded }))
              : undefined
          }
        />
        {expanded && <ul>{page.children.map((child) => renderPage(child, depth + 1))}</ul>}
      </li>
    );
  }

  return <ul>{pages.map((page) => renderPage(page, 0))}</ul>;
}

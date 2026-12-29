// editor/src/components/nav/PageTree.jsx

import { useState } from 'react';
import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import DropLine from '@/components/DropLine';
import { DragHandle, LinkIcon } from '@/components/icons';
import { getPagePath, isLink, treeLabel, treeUrl } from '@/hooks/usePageTree';
import { pinnedPlugins, useSortableList } from '@/hooks/useSortableList';
import NavItem from './NavItem';

/** One draggable page or link, with everything below it. */
function SortableItem({ item, index, dropEdge, children }) {
  const { ref, handleRef, isDragging } = useSortable({
    id: item.id,
    index,
    plugins: pinnedPlugins,
  });
  // Not a tab stop, because it would double those of the whole tree. So by
  // keyboard, only links can be moved for now, from their own screen.
  const handle = (
    <button
      type="button"
      ref={handleRef}
      tabIndex={-1}
      aria-label={`Drag to reorder ${treeLabel(item)}`}
      className="absolute -right-3 top-0 cursor-grab! touch-none px-1.5 py-2 text-ink-muted opacity-0 group-hover/row:opacity-100 hover:text-ink"
    >
      <DragHandle className="h-2.5 w-1.75" />
    </button>
  );
  return (
    <li ref={ref} className={`relative ${isDragging ? 'opacity-50' : ''}`}>
      <DropLine edge={dropEdge} flush />
      {children(handle)}
    </li>
  );
}

/** The pages and links below one page, which can be put in another order. */
function SortableList({ items, onReorder, children }) {
  const { activeItem, dropEdge, providerProps } = useSortableList(items, (moved) =>
    onReorder(moved.map(({ id }) => id)),
  );
  return (
    <DragDropProvider {...providerProps}>
      <ul>
        {items.map((item, index) => (
          <SortableItem key={item.id} item={item} index={index} dropEdge={dropEdge(index)}>
            {(handle) => children(item, handle)}
          </SortableItem>
        ))}
      </ul>
      <DragOverlay style={{ height: 'auto', maxHeight: 'none' }} dropAnimation={null}>
        {activeItem && (
          <div className="truncate rounded-control border border-line-control bg-white px-2.5 py-0.75 shadow-lg">
            {treeLabel(activeItem)}
          </div>
        )}
      </DragOverlay>
    </DragDropProvider>
  );
}

/**
 * PageTree - every page and link, nested. The branch holding the open page is
 * expanded by default; toggling a page by hand overrides that.
 *
 * @param {Array}    pages
 * @param {Object}   pageMap
 * @param {string}   [selectedId]
 * @param {Function} [onReorder] - (ids) => void, with all children of one page;
 *   omit for roles that can't reorder
 */
export default function PageTree({ pages, pageMap, selectedId, onReorder }) {
  const [toggled, setToggled] = useState({});
  const openBranch = new Set(getPagePath(selectedId, pageMap).map((p) => p.id));

  function renderItem(item, depth, handle) {
    const hasChildren = item.children.length > 0;
    const expanded = hasChildren && (toggled[item.id] ?? openBranch.has(item.id));
    return (
      <>
        <div className="group/row relative">
          <NavItem
            to={treeUrl(item)}
            entry={item}
            label={treeLabel(item)}
            selected={item.id === selectedId}
            depth={depth}
            expanded={expanded}
            onToggle={
              hasChildren
                ? () => setToggled((prev) => ({ ...prev, [item.id]: !expanded }))
                : undefined
            }
          >
            {isLink(item) && (
              <span role="img" aria-label="Link" title="Link" className="shrink-0 text-ink-faint">
                <LinkIcon className="h-2.5 w-3" />
              </span>
            )}
          </NavItem>
          {handle}
        </div>
        {expanded && renderList(item.children, depth + 1)}
      </>
    );
  }

  function renderList(items, depth) {
    if (onReorder && items.length > 1) {
      return (
        <SortableList items={items} onReorder={onReorder}>
          {(item, handle) => renderItem(item, depth, handle)}
        </SortableList>
      );
    }
    return (
      <ul>
        {items.map((item) => (
          <li key={item.id}>{renderItem(item, depth)}</li>
        ))}
      </ul>
    );
  }

  return renderList(pages, 0);
}

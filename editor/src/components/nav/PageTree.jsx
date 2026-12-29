// editor/src/components/nav/PageTree.jsx

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import DropLine from '@/components/DropLine';
import { DragHandle, LinkIcon, PlusIcon } from '@/components/icons';
import { newEntryUrl } from '@/hooks/useCreateTreeEntry';
import { getPagePath, isLink, treeLabel, treeUrl } from '@/hooks/usePageTree';
import { pinnedPlugins, useSortableList } from '@/hooks/useSortableList';
import NavItem from './NavItem';

const linkMark = (
  <span role="img" aria-label="Link" title="Link" className="shrink-0 text-ink-faint">
    <LinkIcon className="h-2.5 w-3" />
  </span>
);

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
      className="absolute -right-5 top-0 flex w-4 cursor-grab! touch-none justify-center py-2 text-ink-muted opacity-0 group-hover/row:opacity-100 hover:text-ink"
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

/**
 * The pages and links below one page, which can be put in another order.
 * `last` is a row after them that can't be moved.
 */
function SortableList({ items, onReorder, last, children }) {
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
        {last}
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
 * expanded by default; toggling a page by hand overrides that. A page or
 * link that is being created shows as the open one, last below its parent.
 *
 * @param {Array}    pages
 * @param {Object}   pageMap
 * @param {string}   [selectedId]
 * @param {Object}   [newEntry]  - { kind, title, parentId } of a page or link being created
 * @param {boolean}  [canAdd]    - Offer to add something below each page
 * @param {Function} [onReorder] - (ids) => void, with all children of one page;
 *   omit for roles that can't reorder
 */
export default function PageTree({ pages, pageMap, selectedId, newEntry, canAdd, onReorder }) {
  const [toggled, setToggled] = useState({});
  const newParentId = newEntry?.parentId || null;
  const openBranch = new Set(getPagePath(newParentId || selectedId, pageMap).map((p) => p.id));

  // The place of something new must show, also where it was collapsed by hand.
  const [shownParentId, setShownParentId] = useState(null);
  if (newParentId !== shownParentId) {
    setShownParentId(newParentId);
    setToggled((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([id]) => !openBranch.has(id))),
    );
  }

  function renderItem(item, depth, handle) {
    const hasChildren = item.children.length > 0 || item.id === newParentId;
    const selected = item.id === selectedId;
    const expanded = hasChildren && (toggled[item.id] ?? openBranch.has(item.id));
    return (
      <>
        <div className="group/row relative">
          <NavItem
            to={treeUrl(item)}
            entry={item}
            label={treeLabel(item)}
            selected={selected}
            depth={depth}
            expanded={expanded}
            onToggle={
              hasChildren
                ? () => setToggled((prev) => ({ ...prev, [item.id]: !expanded }))
                : undefined
            }
            action={
              canAdd &&
              !isLink(item) && (
                <Link
                  to={newEntryUrl(item.id)}
                  replace={!!newEntry}
                  // Like the drag handle, no tab stop on every page. By keyboard,
                  // open the page first; its menu has this too.
                  tabIndex={selected ? undefined : -1}
                  aria-label={`Add subsection to ${treeLabel(item)}`}
                  title={`Add subsection to ${treeLabel(item)}`}
                  className={`-mr-1 size-6 shrink-0 items-center justify-center rounded-control text-ink-muted group-has-focus-visible/row:flex group-hover/row:flex hover:bg-panel-active hover:text-ink ${
                    selected ? 'flex' : 'hidden'
                  }`}
                >
                  <PlusIcon className="size-3" />
                </Link>
              )
            }
          >
            {isLink(item) && linkMark}
          </NavItem>
          {handle}
        </div>
        {expanded && renderList(item.children, depth + 1, item.id)}
      </>
    );
  }

  function renderList(items, depth, parentId = null) {
    const last = newEntry && newParentId === parentId && (
      <li>
        <NavItem
          to={newEntryUrl(parentId)}
          entry={{ approved_revision_id: null }}
          label={newEntry.title.trim() || 'Untitled'}
          selected
          depth={depth}
        >
          {newEntry.kind === 'link' && linkMark}
        </NavItem>
      </li>
    );
    if (onReorder && items.length > 1) {
      return (
        <SortableList items={items} onReorder={onReorder} last={last}>
          {(item, handle) => renderItem(item, depth, handle)}
        </SortableList>
      );
    }
    return (
      <ul>
        {items.map((item) => (
          <li key={item.id}>{renderItem(item, depth)}</li>
        ))}
        {last}
      </ul>
    );
  }

  return renderList(pages, 0);
}

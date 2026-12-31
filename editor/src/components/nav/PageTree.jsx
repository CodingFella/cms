// editor/src/components/nav/PageTree.jsx

import { useState } from 'react';
import { Link } from 'react-router-dom';
import DropLine from '@/components/DropLine';
import RowHandle from '@/components/RowHandle';
import SortableList from '@/components/SortableList';
import { LinkIcon, PlusIcon } from '@/components/icons';
import { newEntryUrl } from '@/hooks/useCreateTreeEntry';
import { getPagePath, isLink, treeLabel, treeUrl } from '@/hooks/usePageTree';
import { useSortableRow } from '@/hooks/useSortableList';
import { moveByKey } from '@/utils/sorting';
import { withOpenErrors } from '@/utils/status';
import NavItem from './NavItem';

const linkMark = (
  <span role="img" aria-label="Link" title="Link" className="shrink-0 text-ink-faint">
    <LinkIcon className="h-2.5 w-3" />
  </span>
);

/** One page or link that can be moved, with everything below it. */
function SortableItem({ item, index, selected, dropEdge, children, ...moves }) {
  const { ref, handleRef, isDragging } = useSortableRow({ id: item.id, index });
  return (
    <li ref={ref} data-row className={`relative ${isDragging ? 'opacity-45' : ''}`}>
      <DropLine edge={dropEdge} flush />
      {/* A tab stop on the open page only, or it would double those of the whole
          tree. Alt+Up and Alt+Down work on every page's own link. */}
      <RowHandle
        ref={handleRef}
        name={treeLabel(item)}
        dragging={isDragging}
        tabIndex={selected ? 0 : -1}
        className="-left-5 top-0 h-6.5 w-4"
        {...moves}
      />
      {children(moves.onMove)}
    </li>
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
 * @param {Object}   [openErrors] - See Sidebar
 * @param {Object}   [newEntry]  - { kind, title, parentId } of a page or link being created
 * @param {boolean}  [canAdd]    - Offer to add something below each page
 * @param {Function} [onReorder] - (ids) => void, with all children of one page;
 *   omit for roles that can't reorder
 */
export default function PageTree({ pages, pageMap, selectedId, openErrors, newEntry, canAdd, onReorder }) {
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

  function renderItem(item, depth, onMove) {
    const hasChildren = item.children.length > 0 || item.id === newParentId;
    const selected = item.id === selectedId;
    const expanded = hasChildren && (toggled[item.id] ?? openBranch.has(item.id));
    return (
      <>
        <div
          onKeyDown={(event) => onMove && moveByKey(event, onMove)}
          className="group/row relative"
        >
          <NavItem
            to={treeUrl(item)}
            entry={withOpenErrors(item, openErrors)}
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
                  // Like the dots, no tab stop on every page. By keyboard,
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
        <SortableList
          items={items}
          onReorder={(moved) => onReorder(moved.map(({ id }) => id))}
          labelOf={treeLabel}
        >
          {(rowProps) => (
            <ul>
              {items.map((item, index) => (
                <SortableItem
                  key={item.id}
                  item={item}
                  selected={item.id === selectedId}
                  {...rowProps(index)}
                >
                  {(onMove) => renderItem(item, depth, onMove)}
                </SortableItem>
              ))}
              {last}
            </ul>
          )}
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

// editor/src/components/blocks/BlockCard.jsx

import { useState } from 'react';
import { DragHandle, ChevronRight, ChevronDown, TrashIcon } from '@/components/icons';
import DropLine from '@/components/DropLine';
import StatusBadge from '@/components/StatusBadge';

/**
 * BlockCard — a collapsible card representing a block, container, or the page itself.
 *
 * @param {Object}   entry            - The entry (for status badge + name)
 * @param {string}   name             - Content-type label (e.g. "Hero"). Shown as
 *   a small tag before the title when there is one; used as the plain heading
 *   otherwise (array-field items, and entries with no content to label yet).
 * @param {string}   [title]          - Derived, read-only header label (see
 *   utils/displayTitle). Blocks have no separate title field to edit - the
 *   source field is edited in the card body and this follows it.
 * @param {number}   [number]         - 1-based position, shown as "01"
 * @param {boolean}  isPartOfLayout   - Block inherited from the page's layout:
 *   dashed border, no header fill, and a "Layout" note. It reads as belonging
 *   to another object, which matches the fact that it can't be dragged or
 *   deleted from here (no drag/onDelete is passed for these).
 * @param {boolean}  defaultExpanded  - Start expanded
 * @param {boolean}  [expanded]       - Set together with `onExpandedChange` when
 *   the parent holds this state
 * @param {Function} [onExpandedChange] - (expanded) => void
 * @param {ReactNode} children        - Field controls / nested blocks
 * @param {Function} onDelete         - Delete handler (omit to hide trash icon)
 * @param {Object}   [drag]           - Opt-in drag-to-reorder (dnd-kit useSortable
 *   output): { setNodeRef, setActivatorNodeRef,
 *   isDragging, dragActive, dropEdge }. The handle is the drag activator. `isDragging` is
 *   this card; `dragActive` is true while ANY card in the list is being dragged
 *   (drives "rearrange mode": collapse expanded content so blocks shrink).
 *   { native: true } instead leaves dragging to the page document (Tiptap).
 */
export default function BlockCard({
  entry,
  name,
  title,
  number,
  defaultExpanded = false,
  expanded: controlledExpanded,
  onExpandedChange,
  isPartOfLayout = false,
  children,
  onDelete,
  drag,
}) {
  const [ownExpanded, setOwnExpanded] = useState(defaultExpanded);
  const expanded = controlledExpanded ?? ownExpanded;
  const setExpanded = onExpandedChange ?? setOwnExpanded;
  const hasContent = !!children;

  const isDragging = !!drag?.isDragging; // this card is the "original spot" being dragged
  const rearranging = !!drag?.dragActive; // some card in the list is being dragged
  // Collapse expanded content while rearranging so tall blocks shrink to their
  // headers (the dragged "original spot" collapses too), then restore the
  // user's expanded state when the drag ends.
  const showContent = hasContent && expanded && !rearranging;

  const borderClass = isDragging
    ? 'border-dashed border-sky/60'
    : isPartOfLayout
      ? 'border-dashed border-line-strong'
      : 'border-line-strong';

  return (
    <div
      ref={drag?.setNodeRef}
      className={`relative w-full rounded border transition-[opacity,box-shadow] duration-200 ${borderClass} ${
        isDragging
          ? 'opacity-60 bg-sky/5'
          : rearranging
            ? 'bg-white shadow-sm'
            : ''
      }`}
    >
      {/* Where the dragged block will land (see SortableComposition). */}
      <DropLine edge={drag?.dropEdge} />

      <div
        className={`flex min-h-10 items-center gap-3 px-4 ${
          showContent ? 'rounded-t-[3px]' : 'rounded-[3px]'
        } ${isPartOfLayout || isDragging ? '' : 'bg-panel'}`}
      >
        {/* Drag handle only when draggable; otherwise a spacer keeps the
            titles aligned (layout blocks + array items pass no drag). */}
        {drag?.native ? (
          // Not a button: Tiptap ignores drags that start on form controls.
          <span
            data-drag-handle
            title="Drag to move"
            className="-m-2 shrink-0 cursor-grab p-2 text-ink-muted hover:text-ink"
          >
            <DragHandle className="h-3 w-2" />
          </span>
        ) : drag ? (
          <button
            type="button"
            aria-label="Drag to reorder"
            className={`-m-2 shrink-0 touch-none p-2 ${isDragging ? 'cursor-grabbing! text-sky' : 'cursor-grab! text-ink-muted hover:text-ink'}`}
            ref={drag?.setActivatorNodeRef}
          >
            <DragHandle className="h-3 w-2" />
          </button>
        ) : (
          isPartOfLayout && <span className="w-2 shrink-0" aria-hidden="true" />
        )}

        {number !== undefined && (
          <span className="shrink-0 tabular-nums text-ink-muted">
            {String(number).padStart(2, '0')}
          </span>
        )}

        {/* Content-type tag - only when the heading is the derived label, so
            the name isn't printed twice. */}
        {title && name && (
          <span className="shrink-0 rounded-control bg-white px-2 py-0.5 text-xs">
            {name}
          </span>
        )}

        {/* Heading: the derived label when the entry has content to label by,
            otherwise the content-type name ("Rich Text Section") as the
            empty state. */}
        <span className="min-w-0 flex-1 truncate font-semibold">{title || name}</span>

        {isDragging && (
          <span className="shrink-0 rounded-control bg-sky/10 px-1.5 py-0.5 text-xs font-medium text-sky">
            original spot
          </span>
        )}
        {isPartOfLayout && (
          <span
            className="shrink-0 text-xs text-ink-muted"
            title="This block comes from the page's layout. Edit it in the layout editor."
          >
            Layout
          </span>
        )}
        {entry && <StatusBadge entry={entry} />}

        <div className="-mr-2 flex shrink-0 items-center text-ink-muted">
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label="Delete"
              className="flex size-7 items-center justify-center rounded-control hover:bg-danger/10 hover:text-danger-ink"
            >
              <TrashIcon className="h-4 w-3.5" />
            </button>
          )}
          {/* The chevron is the only collapse toggle. */}
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Collapse' : 'Expand'}
            className="flex size-7 items-center justify-center rounded-control hover:text-ink"
          >
            {expanded ? (
              <ChevronDown className="h-2 w-3" />
            ) : (
              <ChevronRight className="h-3 w-2" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded content — grid-rows trick animates the collapse when a drag
          starts (rearrange mode) without measuring the content height. */}
      {hasContent && expanded && (
        <div
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
            showContent ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="p-5">{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// editor/src/components/blocks/BlockCard.jsx

import { useState } from 'react';
import {
  DragHandle,
  ChevronRight,
  ChevronDown,
  TrashIcon,
  MoreIcon,
  LayoutIcon,
} from '@/components/icons';
import StatusBadge from '@/components/StatusBadge';

/**
 * BlockCard — a collapsible card representing a block, container, or the page itself.
 *
 * @param {Object}   entry            - The entry (for status badge + name)
 * @param {string}   name             - Display name (e.g. "Hero", "Container", "Page")
 * @param {boolean}  isContainer      - Renders dashed border + grid icon
 * @param {boolean}  defaultExpanded  - Start expanded
 * @param {ReactNode} children        - Field controls / nested blocks
 * @param {Function} onDelete         - Delete handler (omit to hide trash icon)
 * @param {Object}   [drag]           - Opt-in drag-to-reorder (dnd-kit useSortable
 *   output): { setNodeRef, setActivatorNodeRef, style, attributes, listeners,
 *   isDragging, dragActive }. The handle is the drag activator. `isDragging` is
 *   this card; `dragActive` is true while ANY card in the list is being dragged
 *   (drives "rearrange mode": collapse expanded content so blocks shrink).
 */
export default function BlockCard({
  entry,
  name,
  isContainer = false,
  defaultExpanded = false,
  isPartOfLayout = false,
  children,
  onDelete,
  drag,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const hasContent = !!children;

  const isDragging = !!drag?.isDragging; // this card is the "original spot" being dragged
  const rearranging = !!drag?.dragActive; // some card in the list is being dragged
  const dropEdge = drag?.dropEdge; // 'top' | 'bottom' | null — where the drop line goes
  // Collapse expanded content while rearranging so tall blocks shrink to their
  // headers (the dragged "original spot" collapses too), then restore the
  // user's expanded state when the drag ends.
  const showContent = hasContent && expanded && !rearranging;

  const borderClass = isDragging
    ? 'border-2 border-dashed border-sky/60'
    : isContainer
      ? 'border border-dashed border-gray-500'
      : 'border border-gray-300';

  return (
    <div
      ref={drag?.setNodeRef}
      style={drag?.style}
      className={`relative rounded w-full transition-[opacity,box-shadow] duration-200 ${borderClass} ${
        isDragging
          ? 'opacity-60 bg-sky/5'
          : rearranging
            ? 'bg-white shadow-sm'
            : ''
      }`}
    >
      {/* Drop line: marks where the dragged block will land (see LayoutCanvas). */}
      {dropEdge && (
        <div
          className={`pointer-events-none absolute left-0 right-0 flex items-center ${
            dropEdge === 'bottom' ? '-bottom-2' : '-top-2'
          }`}
        >
          <div className="h-2 w-2 -ml-0.5 rounded-full bg-sky" />
          <div className="h-0.5 flex-1 rounded-full bg-sky" />
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center gap-4 px-4 py-2 text-gray-600">
        {/* Left group: drag + chevron + name + status */}
        <div className="flex items-center gap-4 flex-1 min-w-0 py-0.75 h-8">
          {/* Drag handle only when the block is draggable. Layout blocks in the
              page editor pass no `drag`, so they get a spacer (keeps the chevron
              aligned) and no grip — they can't be reordered from here. */}
          {drag ? (
            <button
              type="button"
              className={`shrink-0 touch-none ${isDragging ? 'cursor-grabbing text-sky' : 'cursor-grab'}`}
              ref={drag?.setActivatorNodeRef}
              {...drag?.attributes}
              {...drag?.listeners}
            >
              <DragHandle className="w-2 h-3" />
            </button>
          ) : (
            <span className="w-2 shrink-0" aria-hidden="true" />
          )}

          <button
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-controls={`block-content-${entry?.id}`}
            className="flex items-center gap-4 flex-1 cursor-pointer"
          >
            <div className="w-3">
              {expanded ? (
                <ChevronDown className="w-3 h-2 mx-auto" />
              ) : (
                <ChevronRight className="w-2 h-3 mx-auto" />
              )}
            </div>

            <span className="text-xl font-medium leading-[1.1] text-black">
              {name}
            </span>
            {isPartOfLayout && (
              <span
                className="shrink-0"
                title="This block is part of the layout"
                aria-label="Part of layout"
              >
                <LayoutIcon className="w-4 h-4" />
              </span>
            )}

            {entry && <StatusBadge entry={entry} />}

            {isDragging && (
              <span className="shrink-0 rounded bg-sky/10 px-1.5 py-0.5 text-xs font-medium text-sky">
                original spot
              </span>
            )}
          </button>
        </div>

        {/* Right group: action icons */}
        <div className="flex items-center gap-1 shrink-0">
          {onDelete && (
            <button
              onClick={onDelete}
              className="group w-8 h-8 rounded-full cursor-pointer hover:bg-brand-red/10"
            >
              <TrashIcon className="w-4 h-4 mx-auto my-auto group-hover:text-brand-red" />
            </button>
          )}
          <button className="group w-8 h-8 rounded-full cursor-pointer hover:bg-gray-200">
            <MoreIcon className="w-4 h-1 mx-auto my-auto group-hover:text-gray-900" />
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
            <div className="flex flex-col items-start px-10 pt-4 pb-8">{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}

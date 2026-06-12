// editor/src/components/blocks/BlockCard.jsx

import { useState } from 'react';
import {
  DragHandle,
  ChevronRight,
  ChevronDown,
  TrashIcon,
  MoreIcon,
  LayoutIcon,
  GridIcon,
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
 */
export default function BlockCard({
  entry,
  name,
  isContainer = false,
  defaultExpanded = false,
  isPartOfLayout = false,
  dirty = false,
  children,
  onDelete,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const hasContent = !!children;

  const borderClass = isContainer
    ? 'border border-dashed border-gray-500'
    : 'bg-gray-100';

  return (
    <div className={`rounded w-full ${borderClass}`}>
      {/* Header row */}
      <div className="flex items-center gap-4 px-4 py-2 text-gray-600">
        {/* Left group: drag + chevron + name + status */}
        <div className="flex items-center gap-4 flex-1 min-w-0 py-[3px] h-8">
          <button className="shrink-0 cursor-grab">
            <DragHandle className="w-2 h-3" />
          </button>

          <button
            onClick={() => setExpanded(!expanded)}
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

            {entry && <StatusBadge entry={entry} dirty={dirty} />}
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

      {/* Expanded content */}
      {expanded && hasContent && (
        <div className="flex flex-col items-start px-10 pt-4 pb-8">{children}</div>
      )}
    </div>
  );
}

// editor/src/components/blocks/BlockCard.jsx

import { useState } from 'react';
import { ChevronRight, ChevronDown } from '@/components/icons';
import DropLine from '@/components/DropLine';
import { moveByKey } from '@/utils/sorting';
import { countErrors } from '@/utils/status';

/**
 * BlockCard — a collapsible card representing a block, container, or the page itself.
 *
 * @param {string}   name             - Content-type label (e.g. "Hero"). A quiet
 *   caption before the title while collapsed, and the heading while expanded or
 *   when there is no title.
 * @param {string}   [title]          - Derived, read-only header label (see
 *   utils/displayTitle). Blocks have no separate title field to edit - the
 *   source field is edited in the card body and this follows it. Hidden while
 *   expanded, where that field is in view.
 * @param {boolean}  defaultExpanded  - Start expanded
 * @param {boolean}  [expanded]       - Set together with `onExpandedChange` when
 *   the parent holds this state
 * @param {Function} [onExpandedChange] - (expanded) => void
 * @param {number}   [errorCount]     - Shown in the header, also while collapsed
 * @param {Object}   [events]         - Handlers for the whole card, from useShownErrors
 * @param {ReactNode} children        - Field controls / nested blocks
 * @param {ReactNode} [handle]        - A RowHandle, if the card can be moved
 * @param {Function} [onMove]          - (direction, element) => void, for Alt+Up and
 *   Alt+Down in the header
 * @param {Function} [rowRef]          - Receives the card, for dnd-kit
 * @param {boolean}  [dragging]        - Fades the card while it is being dragged
 * @param {'top'|'bottom'|null} [dropEdge] - See DropLine
 * @param {boolean}  [flat]          - Lines above and below instead of a frame, for a block
 *   inside of another one's field
 */
export default function BlockCard({
  name,
  title,
  defaultExpanded = false,
  expanded: controlledExpanded,
  onExpandedChange,
  errorCount = 0,
  events,
  children,
  handle,
  onMove,
  rowRef,
  dragging = false,
  dropEdge,
  flat = false,
}) {
  const [ownExpanded, setOwnExpanded] = useState(defaultExpanded);
  const expanded = controlledExpanded ?? ownExpanded;
  const setExpanded = onExpandedChange ?? setOwnExpanded;
  const hasContent = !!children;

  const showContent = hasContent && expanded;
  const showTitle = !!title && !showContent;

  return (
    <div
      ref={rowRef}
      data-row
      {...events}
      className={`relative w-full transition-opacity ${
        flat ? 'border-y border-line' : 'rounded-md border border-line-control'
      } ${
        dragging ? 'opacity-45' : ''
      }`}
    >
      <DropLine edge={dropEdge} />
      {handle}

      <div
        onKeyDown={(event) => onMove && moveByKey(event, onMove)}
        className={`flex min-h-10 items-center gap-3 ${flat ? 'pr-2' : 'px-4'}`}
      >
        {/* Only beside a title, so the name isn't printed twice. */}
        {showTitle && name && <span className="shrink-0 text-xs text-ink-muted">{name}</span>}
        <span className="min-w-0 flex-1 truncate font-semibold">{showTitle ? title : name}</span>

        {errorCount > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-danger-ink">
            <span className="size-1.5 rounded-full bg-danger" aria-hidden="true" />
            {countErrors(errorCount)}
          </span>
        )}

        {/* The chevron is the only collapse toggle. */}
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse' : 'Expand'}
          className="-mr-2 flex size-7 shrink-0 items-center justify-center rounded-control text-ink-muted hover:text-ink"
        >
          {expanded ? <ChevronDown className="h-2 w-3" /> : <ChevronRight className="h-3 w-2" />}
        </button>
      </div>

      {/* --card-inset lets a list's lines reach the card's edges. */}
      {showContent && (
        <div
          className={`px-(--card-inset) pb-5 pt-2 ${
            flat ? '[--card-inset:0px]' : '[--card-inset:1.25rem]'
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

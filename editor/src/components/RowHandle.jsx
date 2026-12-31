// editor/src/components/RowHandle.jsx

import { Children, useEffect, useRef, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, DragHandle, TrashIcon } from '@/components/icons';
import { moveByKey } from '@/utils/sorting';

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const itemClass =
  'flex min-h-9 w-full items-center gap-2.5 px-3 text-left hover:bg-panel focus-visible:-outline-offset-2 aria-disabled:cursor-default aria-disabled:text-ink-faint aria-disabled:hover:bg-transparent pointer-coarse:min-h-11';

/**
 * RowHandle - the dots beside a row that can be put in another order. Dragging
 * them moves the row, and a click opens a menu to move it by steps or remove it.
 * The same on every screen: pages, layouts, lists, content types, the page tree.
 *
 * Make it a direct child of the row, which needs `data-row` and `relative`:
 * index.css shows the dots of only the innermost row that is pointed at.
 *
 * @param {string}   name          - What the row is, for the button's name
 * @param {Function} [ref]         - Receives the dots, as dnd-kit's handle
 * @param {boolean}  [native]      - Leave dragging to the page document (Tiptap)
 * @param {Function} [onDragStart] - With `native`: handles the drag of the dots
 *   themselves, for a row that Tiptap can't drag
 * @param {boolean}  [dragging]    - This row is being dragged
 * @param {Function} [onMove]      - (direction: -1 | 1, element) => void. The menu
 *   stays open, so a row can be moved several steps.
 * @param {boolean}  [canMoveUp]
 * @param {boolean}  [canMoveDown]
 * @param {Function} [onRemove]    - (byTouch) => void; omit if it can't be removed
 * @param {string}   [keepReason]  - Why it can't be removed now, e.g. "At least 1".
 *   Shown beside a gray Remove
 * @param {ReactNode} [children]   - More of the menu, between moving and removing
 * @param {boolean}  [open]        - Set together with `onOpenChange` when the
 *   parent holds this state
 * @param {Function} [onOpenChange] - (open) => void
 * @param {number}   [tabIndex]
 * @param {string}   [className]   - Position and size, for rows of another height
 */
export default function RowHandle({
  name,
  ref,
  native = false,
  onDragStart,
  dragging = false,
  onMove,
  canMoveUp,
  canMoveDown,
  onRemove,
  keepReason,
  children,
  open: controlledOpen,
  onOpenChange,
  tabIndex = 0,
  className = '-left-7.25 top-1 h-8 w-7.25',
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = (controlledOpen ?? ownOpen) && !dragging;
  const setOpen = onOpenChange ?? setOwnOpen;
  const wrapperRef = useRef(null);
  const dotsRef = useRef(null);

  // A drag that starts while the menu is open closes it for good.
  if (dragging && ownOpen) setOwnOpen(false);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      dotsRef.current?.focus();
    }
    // Capturing, because the page document stops some of these events.
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  });

  function setDots(element) {
    dotsRef.current = element;
    ref?.(element);
  }

  const dots = {
    ref: setDots,
    tabIndex,
    'aria-label': `Options for ${name}`,
    'aria-expanded': open,
    'aria-keyshortcuts': onMove && 'Alt+ArrowUp Alt+ArrowDown',
    onClick: () => setOpen(!open),
    className:
      'row-handle-dots peer flex size-full cursor-grab! touch-none items-center justify-center rounded-control text-ink-muted hover:text-ink focus-visible:-outline-offset-2 aria-expanded:text-ink disabled:hidden',
  };

  const moveItem = (direction, label, icon, keys, enabled) => (
    // Not `disabled`, which would drop the focus when a row reaches the end.
    <button
      type="button"
      data-move={direction}
      aria-disabled={!enabled}
      onClick={(event) =>
        enabled && onMove(direction, event.currentTarget.closest('[data-row]'))
      }
      className={itemClass}
    >
      {icon}
      {label}
      <span aria-hidden="true" className="ml-auto text-xs text-ink-muted pointer-coarse:hidden">
        {isMac ? `⌥${keys}` : `Alt ${keys}`}
      </span>
    </button>
  );

  return (
    <div
      ref={wrapperRef}
      onKeyDown={(event) => onMove && moveByKey(event, onMove)}
      className={`row-handle absolute text-ui ${className}`}
    >
      {native ? (
        // Not a <button>: Tiptap ignores drags that start on form controls.
        <span
          {...dots}
          role="button"
          data-drag-handle
          draggable={onDragStart && true}
          onDragStart={onDragStart}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            setOpen(!open);
          }}
        >
          <DragHandle className="h-3 w-2" />
        </span>
      ) : (
        <button type="button" {...dots}>
          <DragHandle className="h-3 w-2" />
        </button>
      )}

      <span
        aria-hidden="true"
        className="pointer-events-none invisible absolute bottom-full left-0 z-20 mb-1.5 rounded-md border border-line-strong bg-white px-3 py-1.5 text-center text-xs leading-4.5 whitespace-nowrap text-ink-muted opacity-0 shadow-lg transition-opacity peer-hover:visible peer-hover:opacity-100 peer-hover:delay-300 peer-focus-visible:visible peer-focus-visible:opacity-100 peer-active:hidden peer-aria-expanded:hidden pointer-coarse:hidden"
      >
        {(onMove || native) && (
          <>
            <b className="font-semibold text-ink">Drag</b> to move
            <br />
          </>
        )}
        <b className="font-semibold text-ink">Click</b> for options
      </span>

      {open && (
        <div className="absolute top-0 left-full z-8 ml-1.5 w-43 rounded border border-line-strong bg-white py-1 text-ink shadow-lg">
          {onMove && (
            <>
              {moveItem(-1, 'Move up', <ArrowUpIcon className="h-4 w-3.5" />, '↑', canMoveUp)}
              {moveItem(1, 'Move down', <ArrowDownIcon className="h-4 w-3.5" />, '↓', canMoveDown)}
            </>
          )}
          {Children.toArray(children).length > 0 && (
            <div className="my-1 divide-y divide-line border-y border-line">{children}</div>
          )}
          {keepReason && (
            <button type="button" aria-disabled="true" className={itemClass}>
              <TrashIcon className="h-4 w-3.5" />
              Remove
              <span className="ml-auto text-xs text-ink-muted">{keepReason}</span>
            </button>
          )}
          {onRemove && !keepReason && (
            <button
              type="button"
              onClick={(event) => {
                setOpen(false);
                onRemove(event.nativeEvent.pointerType === 'touch');
              }}
              className={`${itemClass} text-danger-ink hover:bg-danger/10`}
            >
              <TrashIcon className="h-4 w-3.5" />
              Remove
            </button>
          )}
        </div>
      )}
    </div>
  );
}

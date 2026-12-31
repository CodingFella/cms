// editor/src/components/fields/ColumnMenu.jsx

import { useRef, useState } from 'react';
import { ArrowUpIcon, MoreIcon, TrashIcon } from '@/components/icons';
import { useMenuDismiss } from '@/hooks/useMenuDismiss';

const itemClass =
  'flex min-h-9 w-full items-center gap-2.5 px-3 text-left hover:bg-panel focus-visible:-outline-offset-2 aria-disabled:cursor-default aria-disabled:text-ink-faint aria-disabled:hover:bg-transparent pointer-coarse:min-h-11';

/**
 * ColumnMenu - the dots in the heading of a table's column, with a menu to move or
 * remove it. Rows have a RowHandle instead, because those can also be dragged.
 *
 * @param {string}   name       - What the column is, for the button's name
 * @param {Function} onMove     - (direction: -1 | 1) => void
 * @param {boolean}  canMoveLeft
 * @param {boolean}  canMoveRight
 * @param {Function} onRemove
 * @param {boolean}  canRemove
 */
export default function ColumnMenu({ name, onMove, canMoveLeft, canMoveRight, onRemove, canRemove }) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const buttonRef = useRef(null);
  useMenuDismiss(open, () => setOpen(false), wrapperRef, buttonRef);

  const item = (label, icon, enabled, action, className = '') => (
    <button
      type="button"
      aria-disabled={!enabled}
      onClick={() => {
        if (!enabled) return;
        setOpen(false);
        buttonRef.current.focus();
        action();
      }}
      className={`${itemClass} ${className}`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div ref={wrapperRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Options for ${name}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-10 w-7 items-center justify-center rounded-control text-ink-muted hover:text-ink focus-visible:-outline-offset-2 aria-expanded:text-ink"
      >
        <MoreIcon className="w-3" />
      </button>
      {open && (
          <div className="absolute top-9 right-0 z-8 w-40 rounded border border-line-strong bg-white py-1 font-normal text-ink shadow-lg">
            {item('Move left', <ArrowUpIcon className="h-4 w-3.5 -rotate-90" />, canMoveLeft, () => onMove(-1))}
            {item('Move right', <ArrowUpIcon className="h-4 w-3.5 rotate-90" />, canMoveRight, () => onMove(1))}
            {item(
              'Remove',
              <TrashIcon className="h-4 w-3.5" />,
              canRemove,
              onRemove,
              canRemove ? 'text-danger-ink hover:bg-danger/10' : '',
            )}
          </div>
      )}
    </div>
  );
}

// editor/src/components/document/BlockMenu.jsx

import { useEffect, useRef } from 'react';
import { MoreIcon, TrashIcon, ArrowUpIcon, ArrowDownIcon } from '@/components/icons';

const itemClass =
  'flex min-h-11 w-full items-center gap-2.5 px-3 text-left hover:bg-panel focus-visible:-outline-offset-2 aria-disabled:cursor-default aria-disabled:text-ink-faint aria-disabled:hover:bg-transparent';

/**
 * BlockMenu - the ⋯ menu of a block in the page document. It is the way to move
 * or remove a block without a keyboard.
 *
 * @param {string}   name        - The block's type, for the button's name
 * @param {boolean}  open
 * @param {Function} onOpenChange - (open) => void
 * @param {boolean}  canMoveUp
 * @param {boolean}  canMoveDown
 * @param {Function} onMove      - (direction: -1 | 1) => void. The menu stays
 *   open, so a block can be moved several steps.
 * @param {Function} onRemove    - (byTouch) => void
 */
export default function BlockMenu({
  name,
  open,
  onOpenChange,
  canMoveUp,
  canMoveDown,
  onMove,
  onRemove,
}) {
  const ref = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!ref.current?.contains(event.target)) onOpenChange(false);
    }
    // Capturing, because the document's editor stops some of these events.
    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  });

  function handleKeyDown(event) {
    if (event.key !== 'Escape' || !open) return;
    onOpenChange(false);
    buttonRef.current.focus();
  }

  const moveItem = (direction, label, icon, enabled) => (
    // Not `disabled`, which would drop the focus when a block reaches the end.
    <button
      type="button"
      data-move={direction}
      aria-disabled={!enabled}
      onClick={() => enabled && onMove(direction)}
      className={itemClass}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div ref={ref} className="relative" onKeyDown={handleKeyDown}>
      {/* The area to tap is larger than the button, but ends at the chevron. */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={`Options for ${name}`}
        aria-expanded={open}
        className={`relative flex size-7 items-center justify-center rounded-control before:absolute before:-inset-y-1.5 before:right-0 before:-left-3 hover:text-ink ${
          open ? 'bg-panel-active text-ink' : ''
        }`}
      >
        <MoreIcon className="w-3" />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-8 mt-1.5 w-45 rounded border border-line-strong bg-white py-1 text-ink shadow-lg">
          {moveItem(-1, 'Move up', <ArrowUpIcon className="h-4 w-3.5" />, canMoveUp)}
          {moveItem(1, 'Move down', <ArrowDownIcon className="h-4 w-3.5" />, canMoveDown)}
          <button
            type="button"
            onClick={(e) => onRemove(e.nativeEvent.pointerType === 'touch')}
            className={itemClass}
          >
            <TrashIcon className="h-4 w-3.5" />
            Remove
          </button>
        </div>
      )}
    </div>
  );
}

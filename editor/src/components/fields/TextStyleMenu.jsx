// editor/src/components/fields/TextStyleMenu.jsx

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from '@/components/icons';

// Each name looks like its style.
const NAME_CLASS = {
  lead: 'text-base',
  h2: 'text-xl/6.5 font-semibold',
  h3: 'text-base font-semibold',
};

/**
 * TextStyleMenu - shows the paragraph style at the cursor and switches it.
 * Portaled to <body> so no card can clip it.
 *
 * With the mouse, focus stays in the editor so that the selection stays
 * visible. The keyboard moves it into the menu.
 *
 * @param {{ key: string, title: string }[]} styles - See buildTextStyles
 * @param {string}   current     - Key of the style at the cursor
 * @param {Function} onSelect    - (style) => void
 * @param {string}   [className] - Classes for the button, such as its width
 */
export default function TextStyleMenu({ styles, current, onSelect, className = '' }) {
  const [position, setPosition] = useState(null); // null: closed
  const focusOnOpen = useRef(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const open = !!position;
  const title = styles.find((style) => style.key === current)?.title ?? 'Text';

  function toggle(event) {
    if (open) {
      setPosition(null);
      return;
    }
    const { left, top, bottom } = buttonRef.current.getBoundingClientRect();
    focusOnOpen.current = event.detail === 0; // pressed with the keyboard
    // Upwards when there is no room below, as for a selection low on the screen
    const upwards = window.innerHeight - bottom < 180 && top > 180;
    setPosition({
      left: Math.max(8, Math.min(left, window.innerWidth - 232)), // its width, and a gap
      ...(upwards ? { bottom: window.innerHeight - top + 4 } : { top: bottom + 4 }),
    });
  }

  useEffect(() => {
    if (!open) return;
    const items = [...menuRef.current.querySelectorAll('button')];
    const checked = items.findIndex((item) => item.ariaChecked === 'true');
    if (focusOnOpen.current) items[Math.max(checked, 0)].focus();

    const close = () => setPosition(null);

    function onPointerDown({ target }) {
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    }

    // Before the editor's own keys, which has focus after opening by mouse.
    function onKeyDown(event) {
      const at = items.indexOf(document.activeElement);
      const from = at === -1 ? checked : at;
      const next = {
        ArrowDown: (from + 1) % items.length,
        ArrowUp: (Math.max(from, 0) - 1 + items.length) % items.length,
        Home: 0,
        End: items.length - 1,
      }[event.key];

      if (next !== undefined) {
        items[next].focus();
      } else if (event.key === 'Escape') {
        if (at !== -1) buttonRef.current?.focus();
        close();
      } else {
        // Enter and Space press the item; anything else goes on without the menu.
        if (at === -1 || event.key === 'Tab') close();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    }

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        title="Text style"
        aria-label={`Text style: ${title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggle}
        className={`flex h-(--toolbar-button,1.5rem) items-center justify-between gap-2 rounded px-2 text-(length:--toolbar-text,0.75rem) font-medium whitespace-nowrap
          ${open ? 'bg-panel-active' : 'hover:bg-panel'} ${className}`}
      >
        {title}
        <ChevronDown className="h-1.5 w-2.5 shrink-0" />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Text style"
            className="fixed z-50 w-56 rounded border border-line-strong bg-white py-1 shadow-lg"
            style={position}
          >
            {styles.map((style) => (
              <button
                key={style.key}
                type="button"
                role="menuitemradio"
                aria-checked={style.key === current}
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setPosition(null);
                  onSelect(style);
                }}
                className="flex w-full items-center justify-between px-2.5 py-1.5 text-left hover:bg-panel focus-visible:bg-panel focus-visible:-outline-offset-2"
              >
                <span className={NAME_CLASS[style.key] || ''}>{style.title}</span>
                {style.key === current && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}

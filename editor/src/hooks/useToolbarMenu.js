// editor/src/hooks/useToolbarMenu.js

import { useEffect, useRef, useState } from 'react';

const NEXT_KEYS = ['ArrowDown', 'ArrowRight'];
const PREVIOUS_KEYS = ['ArrowUp', 'ArrowLeft'];

/**
 * A menu under a toolbar button, portaled to <body> so no card can clip it.
 *
 * With the mouse, focus stays in the editor so that the selection stays
 * visible. The keyboard moves it into the menu.
 *
 * @param {Object} size
 * @param {number} size.width  - In pixels, to keep it on the screen
 * @param {number} size.height
 * @returns {{ position: Object|null, toggle: Function, close: Function, buttonRef, menuRef }}
 *   position: the menu's `style`, or null while it is closed. Its items are buttons.
 */
export function useToolbarMenu({ width, height }) {
  const [position, setPosition] = useState(null);
  const focusOnOpen = useRef(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const open = !!position;

  function toggle(event) {
    if (open) {
      setPosition(null);
      return;
    }
    const { left, top, bottom } = buttonRef.current.getBoundingClientRect();
    focusOnOpen.current = event.detail === 0; // pressed with the keyboard
    // Upwards when there is no room below, as for a selection low on the screen
    const upwards = window.innerHeight - bottom < height && top > height;
    setPosition({
      left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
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
      let next;
      if (NEXT_KEYS.includes(event.key)) next = (from + 1) % items.length;
      else if (PREVIOUS_KEYS.includes(event.key)) {
        next = (Math.max(from, 0) - 1 + items.length) % items.length;
      } else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = items.length - 1;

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

  return { position, toggle, close: () => setPosition(null), buttonRef, menuRef };
}

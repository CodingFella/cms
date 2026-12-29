// editor/src/hooks/useModalFocus.js

import { useEffect, useRef } from 'react';

/**
 * Keyboard behavior for a modal: moves focus in, keeps Tab inside, closes on
 * Escape, and returns focus to the opener.
 *
 * @param {Function} onClose
 * @returns {{ ref: Object, onKeyDown: Function, tabIndex: number }} spread on
 *   the dialog element
 */
export function useModalFocus(onClose) {
  const ref = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    ref.current.focus();
    return () => opener?.focus?.();
  }, []);

  function onKeyDown(e) {
    if (e.key === 'Escape') onClose();
    if (e.key !== 'Tab') return;
    const stops = ref.current.querySelectorAll(
      ':is(button, input:not([type="file"]), textarea, a[href]):not(:disabled)',
    );
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return { ref, onKeyDown, tabIndex: -1 };
}

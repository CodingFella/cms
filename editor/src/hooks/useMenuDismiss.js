// editor/src/hooks/useMenuDismiss.js

import { useEffect } from 'react';

/**
 * Closes an open menu on a click outside of it, and on Escape, which also gives the
 * focus back to its button.
 *
 * @param {boolean}  open
 * @param {Function} close
 * @param {{ current: Element }} wrapperRef - Around the button and the menu
 * @param {{ current: Element }} buttonRef
 */
export function useMenuDismiss(open, close, wrapperRef, buttonRef) {
  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!wrapperRef.current?.contains(event.target)) close();
    }
    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
      buttonRef.current?.focus();
    }
    // Capturing, because the page document stops some of these events.
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape, true);
    };
  });
}

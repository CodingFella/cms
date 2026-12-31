// editor/src/hooks/useShownErrors.js

import { useEffect, useRef, useState } from 'react';

/** Whether the pointer is on an element's scrollbar, which leaves nothing. */
function onScrollbar({ target, offsetX, offsetY }) {
  return (
    target instanceof HTMLElement &&
    ((target.scrollHeight > target.clientHeight && offsetX > target.clientWidth) ||
      (target.scrollWidth > target.clientWidth && offsetY > target.clientHeight))
  );
}

/**
 * Decides which errors to show: none that come up while someone is still busy in a
 * block, and all of them once they leave it. Errors that showed when they came in
 * stay, until they are corrected.
 *
 * Leaving is a click or focus anywhere else. Menus and dialogs that a block opens are
 * part of it, also those that are drawn elsewhere on the page, because React passes
 * their events on to the block.
 *
 * @returns {{ shown, enter, eventsFor, showAll }}
 *   shown(key, errors): those to show for a block.
 *   enter(key): a block that was just added is the one being edited.
 *   eventsFor(key, errors): props for the element around a block, with the errors it
 *   shows now.
 *   showAll(): also those of the block being edited, for when publishing is refused
 */
export function useShownErrors() {
  // The block being edited: { key, known, entered }. `known` are the paths of the
  // errors that showed before; `entered` is false until the focus has been in it.
  const [active, setActive] = useState(null);
  const insideRef = useRef(null); // the last event that was in a block

  useEffect(() => {
    // React's handlers have run by the time an event gets to the document.
    function onEvent(event) {
      if (event === insideRef.current || onScrollbar(event)) return;
      // Adding a block moves the focus around before it gets to its first field.
      setActive((prev) => (prev && !prev.entered && event.type === 'focusin' ? prev : null));
    }
    document.addEventListener('pointerdown', onEvent);
    document.addEventListener('focusin', onEvent);
    return () => {
      document.removeEventListener('pointerdown', onEvent);
      document.removeEventListener('focusin', onEvent);
    };
  }, []);

  function eventsFor(key, shownNow) {
    function onInside({ nativeEvent }) {
      insideRef.current = nativeEvent;
      if (active?.key === key && active.entered) return;
      setActive({
        key,
        known: active?.key === key ? active.known : Object.keys(shownNow),
        entered: true,
      });
    }
    return { onFocusCapture: onInside, onPointerDownCapture: onInside };
  }

  function shown(key, errors) {
    if (active?.key !== key) return errors;
    return Object.fromEntries(
      Object.entries(errors).filter(([path]) => active.known.includes(path)),
    );
  }

  return {
    shown,
    enter: (key) => setActive({ key, known: [], entered: false }),
    eventsFor,
    showAll: () => setActive(null),
  };
}

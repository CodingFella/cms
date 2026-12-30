// editor/src/hooks/useLinkPopup.js

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { posToDOMRect } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { closeLinkPopup, getLinkPopup, leaveLinkPopup } from '@/components/fields/richTextLinks';

const GAP = 6;
const MARGIN = 8;

/** Below the text, or above it when only that has room; always on the screen. */
function placeAt(editor, { from, to }, { offsetWidth: width, offsetHeight: height }) {
  let text;
  try {
    text = posToDOMRect(editor.view, from, to);
  } catch {
    return { left: MARGIN, top: MARGIN }; // no layout (tests)
  }
  const left = Math.max(MARGIN, Math.min(text.left, window.innerWidth - width - MARGIN));
  const below = window.innerHeight - text.bottom - GAP - MARGIN;
  // By its bottom, so that it stays at the text when its list gets longer.
  if (below < height && text.top > window.innerHeight - text.bottom) {
    return { left, bottom: window.innerHeight - text.top + GAP };
  }
  return { left, top: text.bottom + GAP };
}

/**
 * The popup for links: whether it is open and where, and what closes it.
 *
 * @param {import('@tiptap/react').Editor} editor
 * @returns {{ popup: import('@/components/fields/richTextLinks').LinkPopup|null,
 *   position: Object|null, popupRef }} position: its `style`, null until measured
 */
export function useLinkPopup(editor) {
  const popup = useEditorState({ editor, selector: ({ editor }) => getLinkPopup(editor.state) });
  const [position, setPosition] = useState(null);
  const popupRef = useRef(null);
  const open = !!popup;

  useLayoutEffect(() => {
    if (!popup) return;
    const place = () => {
      if (popupRef.current && !editor.isDestroyed) {
        setPosition(placeAt(editor, popup, popupRef.current));
      }
    };
    place();
    const resized = new ResizeObserver(place); // its list has loaded
    resized.observe(popupRef.current);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      resized.disconnect();
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [editor, popup]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown({ target }) {
      if (!popupRef.current?.contains(target)) closeLinkPopup(editor);
    }
    // Before the editor's own Escape, which selects the paragraph.
    function onKeyDown(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      leaveLinkPopup(editor);
    }
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [editor, open]);

  return { popup, position, popupRef };
}

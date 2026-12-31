// editor/src/hooks/useNodeDrag.js

import { useEffect, useRef, useState } from 'react';

/**
 * Dragging a block, or the full width line, of the page document, which Tiptap does.
 * This adds a small label as the drag image, and says whether it is being dragged.
 * @returns {{ ref: Object, ghostRef: Object, dragging: boolean }} ref: for the element
 *   in the node view; ghostRef: for its DragGhost
 */
export function useNodeDrag() {
  const ref = useRef(null);
  const ghostRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  // Tiptap uses the whole card, forms and all, as the drag image. On `document`
  // so it runs after Tiptap's own handler.
  useEffect(() => {
    function onDragStart(event) {
      if (!ref.current || event.target !== ref.current.closest('[draggable]')) return;
      // Selecting text past the edge of its field also starts a drag, which Tiptap
      // cancels. No `dragend` follows then, so the block would stay faded.
      if (event.defaultPrevented) return;
      event.dataTransfer?.setDragImage(ghostRef.current, -10, 20);
      // Later, because Chrome ends a drag whose source changes as it starts.
      setTimeout(() => setDragging(true));
    }
    const onDragEnd = () => setTimeout(() => setDragging(false));
    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('dragend', onDragEnd);
    return () => {
      document.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('dragend', onDragEnd);
    };
  }, []);

  return { ref, ghostRef, dragging };
}

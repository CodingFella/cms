// editor/src/hooks/useTextRow.js

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NodeSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import { moveNode, moveTarget, placeNode } from '@/components/document/documentModel';
import { isEmpty, isText, topNodes } from '@/components/document/sectionSettings';
import { showMovedRow } from '@/utils/movedRow';

const DOTS_WIDTH = 44; // pixels beside the text where pointing still counts

/** Middle of the first line of a text node's element, from the element's top. */
function firstLine(element) {
  const line = element.querySelector('p') || element;
  const { lineHeight, paddingTop } = getComputedStyle(line);
  const above = line.getBoundingClientRect().top - element.getBoundingClientRect().top;
  return above + parseFloat(paddingTop) + parseFloat(lineHeight) / 2;
}

/**
 * The row of dots beside the page document's text: which paragraph, heading, list
 * or quote it belongs to, and moving that one. There is one for all of them, beside
 * the text that is pointed at, or else the text with the cursor. (Dots inside each
 * would be part of the text that is edited.)
 *
 * While its menu is open or it is dragged, the text is selected as a whole.
 *
 * @param {Object} editor
 * @returns {Object} rowRef: for the element that is laid over the text; `row` is
 *   null when there is no text to show it for
 */
export function useTextRow(editor) {
  // Any change can move the text, so follow all of them.
  const state = useEditorState({
    editor,
    selector: ({ editor }) => editor.state,
    equalityFn: Object.is,
  });
  const { doc, selection } = state;
  const [pointedPos, setPointedPos] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [drop, setDrop] = useState(null); // { top, gap }: the line, and its position in the document
  const rowRef = useRef(null);
  const ghostRef = useRef(null);

  // Editing hides the dots until the pointer moves again.
  const [seen, setSeen] = useState({ doc, selection });
  if (seen.doc !== doc || seen.selection !== selection) {
    setSeen({ doc, selection });
    setPointedPos(null);
    if (!(selection instanceof NodeSelection)) setMenuOpen(false);
  }

  const { $from } = selection;
  const selectedPos = $from.depth ? $from.before(1) : $from.pos;
  const pos = menuOpen || dragging ? selectedPos : (pointedPos ?? selectedPos);
  const node = pos < doc.content.size ? doc.nodeAt(pos) : null;
  const row = node && isText(node) && !isEmpty(node) ? { node, pos } : null;

  // Keep the dots at the text's first line, also when something above it grows.
  useLayoutEffect(() => {
    function place() {
      const text = row && editor.view.nodeDOM(row.pos);
      if (!rowRef.current || !text?.getBoundingClientRect) return;
      rowRef.current.style.top = `${text.offsetTop}px`;
      rowRef.current.style.height = `${text.offsetHeight}px`;
      rowRef.current.style.setProperty('--first-line', `${firstLine(text)}px`);
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(editor.view.dom);
    return () => observer.disconnect();
  });

  useEffect(() => {
    function onMouseMove({ clientX: x, clientY: y, target, buttons }) {
      if (buttons || editor.isDestroyed) return;
      const page = editor.view.dom;
      const { left, right } = page.getBoundingClientRect();
      let found = null;
      if (page.closest('[data-document]')?.contains(target) && x > left - DOTS_WIDTH && x < right) {
        const at = topNodes(editor.state.doc).find((item) => {
          const box = editor.view.nodeDOM(item.pos)?.getBoundingClientRect?.();
          return box && y >= box.top - 4 && y <= box.bottom + 4;
        });
        if (at && isText(at.node) && !isEmpty(at.node)) found = at.pos;
      }
      setPointedPos(found);
    }
    document.addEventListener('mousemove', onMouseMove);
    return () => document.removeEventListener('mousemove', onMouseMove);
  }, [editor]);

  /**
   * Follow the drag of the text at `from`. It only goes between other rows, never
   * into a list, a quote or a block's field, so the document's own dragging, which
   * allows that, must not see these events: not even the first, so don't wait for
   * a render before listening.
   */
  function followDrag({ from, to }) {
    const area = editor.view.dom.closest('[data-document]');
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    // Null beside itself, where it would stay.
    const targetAt = (event) => {
      const target = nearestGap(editor, event.clientY);
      return target.gap === from || target.gap === to ? null : target;
    };

    document.addEventListener(
      'dragover',
      (event) => {
        if (!area.contains(event.target)) {
          setDrop(null);
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = 'move';
        setDrop(targetAt(event));
      },
      options,
    );
    document.addEventListener(
      'drop',
      (event) => {
        if (!area.contains(event.target)) return;
        event.preventDefault();
        event.stopPropagation();
        const target = targetAt(event);
        if (!target) return;
        placeNode(editor, from, target.gap > from ? target.gap - (to - from) : target.gap);
        editor.view.focus(); // for Cmd+Z
        requestAnimationFrame(() => showMovedRow(rowRef.current));
      },
      options,
    );
    document.addEventListener(
      'dragend',
      () => {
        listening.abort();
        // Later than the start, however short the drag was.
        setTimeout(() => setDragging(false));
        setDrop(null);
      },
      options,
    );
  }

  return {
    rowRef,
    ghostRef,
    row,
    pointed: pointedPos !== null,
    dragging,
    dropTop: drop?.top ?? null,
    menuOpen,
    setMenuOpen(open) {
      if (open) editor.commands.setNodeSelection(row.pos);
      setMenuOpen(open);
    },
    canMove: (direction) => menuOpen && moveTarget(doc, row.pos, direction) !== null,
    move(direction) {
      moveNode(editor, row.pos, direction);
      requestAnimationFrame(() => showMovedRow(rowRef.current));
    },
    startDrag(event) {
      editor.commands.setNodeSelection(row.pos);
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', row.node.textContent);
      event.dataTransfer.setDragImage(ghostRef.current, -10, 20);
      followDrag(editor.state.selection);
      // Later, because Chrome ends a drag whose source changes as it starts.
      setTimeout(() => setDragging(true));
    },
  };
}

/** The space between two rows that is nearest to a height on the screen. */
function nearestGap(editor, y) {
  const page = editor.view.dom.getBoundingClientRect();
  const boxes = topNodes(editor.state.doc).map(({ node, pos }) => ({
    pos,
    end: pos + node.nodeSize,
    box: editor.view.nodeDOM(pos).getBoundingClientRect(),
  }));
  const gaps = boxes.map(({ pos, box }, i) => ({
    gap: pos,
    line: i ? (boxes[i - 1].box.bottom + box.top) / 2 : box.top - 6,
  }));
  gaps.push({ gap: boxes.at(-1).end, line: boxes.at(-1).box.bottom + 6 });
  const { gap, line } = gaps.reduce((a, b) => (Math.abs(b.line - y) < Math.abs(a.line - y) ? b : a));
  return { gap, top: line - page.top };
}

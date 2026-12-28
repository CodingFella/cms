// editor/src/hooks/useSlashMenu.js

import { useRef, useState } from 'react';

/**
 * State for the "/" menu of a Tiptap editor.
 *
 * @returns {{ slash, updateSlash, slashRender }} `slash` and `updateSlash` go
 *   to SlashMenu, `slashRender` to buildExtensions.
 */
export function useSlashMenu() {
  // Slash menu: { items, index, rect, exec } while open, else null. The ref
  // mirrors the state because the Suggestion plugin's keyboard handler needs
  // synchronous access; everything it closes over is render-stable.
  const [slash, setSlash] = useState(null);
  const slashRef = useRef(null);
  function updateSlash(next) {
    slashRef.current = next;
    setSlash(next);
  }

  function slashRender() {
    const fromProps = (props, index) => {
      if (!props.items.length) return null;
      let rect;
      try {
        // coordsAtPos needs real layout; jsdom (tests) throws or returns junk.
        rect = props.clientRect?.() || null;
      } catch {
        rect = null;
      }
      return { items: props.items, index, rect, exec: props.command };
    };
    return {
      onStart: (props) => updateSlash(fromProps(props, 0)),
      onUpdate: (props) => {
        const kept = Math.min(
          slashRef.current?.index ?? 0,
          Math.max(props.items.length - 1, 0),
        );
        updateSlash(fromProps(props, kept));
      },
      // Escape is dismissed by the Suggestion plugin itself (then onExit).
      onKeyDown: ({ event }) => {
        const cur = slashRef.current;
        if (!cur) return false;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          updateSlash({
            ...cur,
            index: (cur.index + delta + cur.items.length) % cur.items.length,
          });
          return true;
        }
        if (event.key === 'Enter') {
          cur.exec(cur.items[cur.index]);
          return true;
        }
        return false;
      },
      onExit: () => updateSlash(null),
    };
  }

  return { slash, updateSlash, slashRender };
}

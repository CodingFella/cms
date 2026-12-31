// editor/src/components/fields/SlashMenu.jsx

import { createPortal } from 'react-dom';
import {
  BlockquoteIcon,
  BulletListIcon,
  OrderedListIcon,
  PlusCircleIcon,
} from '@/components/icons';

// Row icons for the slash menu, keyed by slash item `key` (richTextSlash.js).
const SLASH_GLYPHS = {
  paragraph: '¶',
  lead: 'Aa',
  h2: 'H2',
  h3: 'H3',
  h4: 'H4',
  h5: 'H5',
  ul: <BulletListIcon className="mx-auto h-3 w-3" />,
  ol: <OrderedListIcon className="mx-auto h-3 w-3" />,
  blockquote: <BlockquoteIcon className="mx-auto h-3 w-3" />,
};

/**
 * SlashMenu - the menu opened by typing "/". Portaled to <body> so no card can
 * clip it. State comes from useSlashMenu.
 */
export default function SlashMenu({ slash, updateSlash }) {
  if (!slash?.rect) return null;

  // Open towards whichever side of the cursor has more room.
  const { top, bottom } = slash.rect;
  const below = window.innerHeight - bottom;
  const vertical =
    below >= top || below > 380
      ? { top: bottom + 4, maxHeight: below - 12 }
      : { bottom: window.innerHeight - top + 4, maxHeight: top - 12 };

  return createPortal(
      <div
        role="listbox"
        aria-label="Insert block"
        className="fixed z-50 w-56 overflow-y-auto rounded border border-line-strong bg-white py-1 shadow-lg"
        style={{ left: slash.rect.left, ...vertical }}
      >
        {slash.items.map((item, i) => (
          <button
            key={item.key}
            type="button"
            role="option"
            aria-selected={i === slash.index}
            onMouseDown={(e) => e.preventDefault()}
            onMouseEnter={() => updateSlash({ ...slash, index: i })}
            onClick={() => slash.exec(item)}
            className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left
              ${i === slash.index ? 'bg-panel' : ''}`}
          >
            <span className="w-6 shrink-0 text-center text-xs font-medium text-ink-muted">
              {SLASH_GLYPHS[item.key] || <PlusCircleIcon className="mx-auto size-4" />}
            </span>
            {item.title}
          </button>
        ))}
      </div>,
    document.body,
  );
}

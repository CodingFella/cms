// editor/src/components/fields/TextStyleMenu.jsx

import { createPortal } from 'react-dom';
import { ChevronDown } from '@/components/icons';
import { useToolbarMenu } from '@/hooks/useToolbarMenu';

// Each name looks like its style.
const NAME_CLASS = {
  lead: 'text-base',
  h2: 'text-xl/6.5 font-semibold',
  h3: 'text-base font-semibold',
  h4: 'font-semibold',
  h5: 'font-medium text-ink-muted',
};

/**
 * TextStyleMenu - shows the paragraph style at the cursor and switches it.
 *
 * @param {{ key: string, title: string }[]} styles - See buildTextStyles
 * @param {string}   current     - Key of the style at the cursor
 * @param {Function} onSelect    - (style) => void
 * @param {string}   [className] - Classes for the button, such as its width
 */
export default function TextStyleMenu({ styles, current, onSelect, className = '' }) {
  const { position, toggle, close, buttonRef, menuRef } = useToolbarMenu({ width: 224, height: 250 });
  const open = !!position;
  const title = styles.find((style) => style.key === current)?.title ?? 'Text';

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
                  close();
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

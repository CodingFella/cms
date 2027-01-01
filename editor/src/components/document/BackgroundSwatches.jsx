// editor/src/components/document/BackgroundSwatches.jsx

import { useState } from 'react';
import { NO_BACKGROUND } from './blockBackground';

/**
 * BackgroundSwatches - a row of colors, with the name of the one that is pointed
 * at, or else of the current one, above it.
 *
 * @param {Object[]} backgrounds - [{ value, label, color }]
 * @param {string}   current     - A color, 'none' or 'mixed'
 * @param {Function} onSelect    - (value) => void
 * @param {boolean}  [inMenu]    - Inside an element with role="menu"
 */
export default function BackgroundSwatches({ backgrounds, current, onSelect, inMenu = false }) {
  const [pointed, setPointed] = useState(null);
  const options = [{ value: NO_BACKGROUND, label: 'None' }, ...backgrounds];
  const named = options.find(({ value }) => value === (pointed ?? current));

  return (
    <div className="px-3 py-2 text-ui" role="group" aria-label="Background">
      <p aria-hidden="true" className="mb-1.5 text-xs text-ink-muted">
        Background: <span className="text-ink">{named?.label ?? 'Mixed'}</span>
      </p>
      <div className="-mx-1 flex gap-1">
        {options.map(({ value, label, color }) => (
          <button
            key={value}
            type="button"
            aria-label={label}
            {...(inMenu
              ? { role: 'menuitemradio', 'aria-checked': value === current, tabIndex: -1 }
              : { 'aria-pressed': value === current })}
            // Don't take the focus, and thereby the selection, from the editor.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(value)}
            onMouseEnter={() => setPointed(value)}
            onMouseLeave={() => setPointed(null)}
            onFocus={() => setPointed(value)}
            onBlur={() => setPointed(null)}
            className={`flex size-8 shrink-0 items-center justify-center rounded hover:bg-panel focus-visible:-outline-offset-2 ${
              value === current ? 'ring-2 ring-ink ring-inset' : ''
            }`}
          >
            <Swatch color={color} className="size-5" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Swatch - a color, or a line through an empty square for none. */
export function Swatch({ color, className = '' }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="18"
        height="18"
        rx="3"
        fill={color || '#fff'}
        className="stroke-ink-muted"
        strokeWidth="1.25"
      />
      {!color && <path d="M3 17L17 3" className="stroke-danger" strokeWidth="1.5" />}
    </svg>
  );
}

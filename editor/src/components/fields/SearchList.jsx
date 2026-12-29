// editor/src/components/fields/SearchList.jsx

import { useState } from 'react';

/**
 * SearchList - a text box, and below it a list of what was found to choose from
 * with the mouse or the arrow keys. For fields that choose terms or entries.
 * Put it in a box drawn with `controlClass`.
 *
 * @param {string}   id
 * @param {string}   label
 * @param {string}   text          - What is typed
 * @param {Function} onTextChange  - (text) => void
 * @param {{ id: string, label: string, note?: string }[]} options
 * @param {Function} onChoose      - (option) => void
 * @param {string}   [message]     - Below the options, or instead of them
 * @param {string}   [placeholder]
 * @param {Function} [onBackspace] - In an empty text box
 * @param {boolean}  [invalid]
 * @param {boolean}  [autoFocus]
 * @param {ReactNode} [children]   - What is chosen, before the text box
 */
export function SearchList({
  id,
  label,
  text,
  onTextChange,
  options,
  onChoose,
  message,
  placeholder = 'Search',
  onBackspace,
  invalid,
  autoFocus,
  children,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const current = Math.min(active, options.length - 1);

  function choose(option) {
    setActive(0);
    onChoose(option);
  }

  function handleKeyDown(event) {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (!open || !options.length) return;
      setActive((current + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (key === 'Enter') {
      event.preventDefault(); // it must not submit a form around the field
      if (open && options[current]) choose(options[current]);
    } else if (key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
    } else if (key === 'Backspace' && !text) {
      onBackspace?.();
    }
  }

  return (
    <div onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <div className="flex min-h-9.5 flex-wrap items-center gap-1.5 px-2 py-1.25">
        {children}
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && options[current] ? `${id}-${current}` : undefined}
          aria-invalid={invalid || undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            onTextChange(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onClick={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="h-6.5 min-w-24 flex-1 bg-transparent px-1.5 outline-none placeholder:text-ink-faint"
        />
      </div>

      {/* In the flow and not floating, because blocks cut off what sticks out.
          Not a <ul>: in the page document, .richtext-body would style it. */}
      {open && (
        <div className="max-h-60 overflow-y-auto border-t border-line py-1">
          <div id={`${id}-list`} role="listbox" aria-label={label}>
            {options.map((option, i) => (
              <div
                key={option.id || 'add'}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === current}
                ref={i === current ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                // Before the text box loses focus, which would close the list
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(option);
                }}
                onMouseMove={() => i !== current && setActive(i)}
                className={`flex cursor-pointer gap-3 px-3.5 py-1 ${i === current ? 'bg-panel-active' : ''}`}
              >
                <span className="truncate">{option.label}</span>
                {option.note && (
                  <span className="ml-auto max-w-1/2 shrink-0 truncate text-ink-muted">{option.note}</span>
                )}
              </div>
            ))}
          </div>
          {message && (
            <p role="status" className="px-3.5 py-1 text-ink-muted">
              {message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The chosen items, before the text box. */
export function Chips({ label, children }) {
  return (
    <div role="list" aria-label={`Chosen: ${label}`} className="contents">
      {children}
    </div>
  );
}

/**
 * One chosen item.
 * @param {string}   label
 * @param {string}   [title]
 * @param {boolean}  [strong]   - It counts most
 * @param {Function} [onFirst]  - Puts it before the others
 * @param {Function} onRemove
 */
export function Chip({ label, title, strong, onFirst, onRemove }) {
  return (
    <span
      role="listitem"
      title={title}
      className="flex h-6.5 max-w-full items-center rounded-control bg-panel-active pl-2"
    >
      {onFirst ? (
        <button
          type="button"
          title="Put first"
          aria-label={`Put ${label} first`}
          onClick={onFirst}
          className="truncate hover:underline"
        >
          {label}
        </button>
      ) : (
        <span className={`truncate ${strong ? 'font-semibold' : ''}`}>{label}</span>
      )}
      <button
        type="button"
        aria-label={`Remove ${label}`}
        onClick={onRemove}
        className="flex size-6.5 shrink-0 items-center justify-center text-ink-muted hover:text-danger-ink"
      >
        <span aria-hidden="true">×</span>
      </button>
    </span>
  );
}

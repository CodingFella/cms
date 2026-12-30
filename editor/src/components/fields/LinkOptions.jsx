// editor/src/components/fields/LinkOptions.jsx

import { LinkIcon, PageIcon } from '@/components/icons';
import { linkOptionId } from '@/hooks/useLinkOptions';

/**
 * LinkOptions - the pages to choose from below a text box that keeps the focus.
 *
 * @param {string}   id       - Of the list, for the text box's `aria-controls`
 * @param {Object}   search   - From useLinkOptions
 * @param {Function} onChoose - (url) => void
 */
export default function LinkOptions({ id, search, onChoose }) {
  const { options, current, message, heading, setCurrent } = search;
  if (!options.length && !message) return null;

  // Not a <ul>: in the page document, .richtext-body would style it.
  return (
    <div className="max-h-65 overflow-y-auto border-t border-line py-1">
      {heading && <div className="px-3 py-1 text-xs text-ink-muted">{heading}</div>}
      <div id={id} role="listbox" aria-label="Pages">
        {options.map((option, i) => {
          const Icon = option.typed ? LinkIcon : PageIcon;
          return (
            <div
              key={option.id}
              id={linkOptionId(id, i)}
              role="option"
              aria-selected={i === current}
              ref={i === current ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
              onMouseDown={(e) => e.preventDefault()} // keeps the focus in the text box
              onClick={() => onChoose(option.url)}
              onMouseMove={() => i !== current && setCurrent(i)}
              className={`flex cursor-pointer gap-2.5 px-3 py-1.25 ${i === current ? 'bg-panel-active' : ''}`}
            >
              <Icon className="mt-0.75 size-3.5 shrink-0 text-ink-muted" />
              <div className="min-w-0">
                <div className="truncate font-medium">{option.label}</div>
                {!option.typed && (
                  <div className="truncate text-xs text-ink-muted">{option.url}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {message && (
        <div role="status" className="px-3 py-1 text-ink-muted">
          {message}
        </div>
      )}
    </div>
  );
}

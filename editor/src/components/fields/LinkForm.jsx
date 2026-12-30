// editor/src/components/fields/LinkForm.jsx

import { useId, useState } from 'react';
import { LinkIcon, PageIcon, SearchIcon } from '@/components/icons';
import { useLinkSearch } from '@/hooks/useLinkSearch';
import { useLinkTarget } from '@/hooks/useLinkTarget';
import { toHref } from '@/utils/links';
import LinkActions from './LinkActions';

/**
 * LinkForm - find a page to link to, or type or paste an address.
 *
 * @param {string|null} url      - Where the link leads now; null for a new one
 * @param {string}   [pageId]    - The page that the link is on, for suggestions
 * @param {Function} onApply     - (url) => void
 * @param {Function} onRemove    - For a link that exists
 * @param {Function} onCancel
 */
export default function LinkForm({ url, pageId, onApply, onRemove, onCancel }) {
  const id = useId();
  const [text, setText] = useState(url || '');
  const [active, setActive] = useState(null); // null: the first one, once something is typed
  const target = useLinkTarget(url);

  const typed = text.trim();
  const unchanged = !!url && typed === url;
  const href = unchanged ? null : toHref(typed);
  // A full address isn't a page here.
  const searches = !unchanged && (!href || href.startsWith('/'));
  const { pages, loading, error } = useLinkSearch(searches ? typed : null, pageId);

  const options = pages.map((page) => ({ ...page, Icon: PageIcon }));
  if (href && !pages.some((page) => page.url === href)) {
    options.unshift({ id: 'typed', label: `Link to ${href}`, url: href, Icon: LinkIcon });
  }
  // Enter in the empty box must not pick a suggestion.
  const current = Math.min(active ?? (typed ? 0 : -1), options.length - 1);
  const optionId = (i) => `${id}-${i}`;

  let message = null;
  if (error) message = error;
  else if (searches && !loading && !options.length) {
    message = typed
      ? 'No pages found. To link elsewhere, paste the full address.'
      : 'Type part of a page’s name.';
  }

  function handleKeyDown(event) {
    const { key } = event;
    if ((key === 'ArrowDown' || key === 'ArrowUp') && options.length) {
      event.preventDefault();
      const from = key === 'ArrowUp' ? Math.max(current, 0) : current;
      setActive((from + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (key === 'Enter') {
      event.preventDefault();
      const option = options[current];
      if (unchanged) onCancel();
      // Until the search is done, the pages are those of the text before.
      else if (option && (!loading || option.id === 'typed')) onApply(option.url);
    } else return;
    event.stopPropagation(); // the popup is inside of the block's card for React
  }

  return (
    <div className="w-100 max-w-full">
      <div className="flex h-10 items-center gap-2 pr-1.5 pl-3">
        <SearchIcon className="size-3.25 shrink-0 text-ink-muted" />
        <input
          role="combobox"
          aria-label="Page or address to link to"
          aria-expanded={options.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={options[current] ? optionId(current) : undefined}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          onFocus={(e) => e.target.select()}
          value={text}
          placeholder="Find a page or paste a link"
          onChange={(e) => {
            setText(e.target.value);
            setActive(null);
          }}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-muted"
        />
        {url && <LinkActions openUrl={target.openUrl} onRemove={onRemove} />}
      </div>

      {(options.length > 0 || message) && (
        <div className="max-h-65 overflow-y-auto border-t border-line py-1">
          {!typed && options.length > 0 && (
            <p className="px-3 py-1 text-xs text-ink-muted">
              {pageId ? 'Nearby pages' : 'Pages'}
            </p>
          )}
          <div id={`${id}-list`} role="listbox" aria-label="Pages">
            {options.map(({ Icon, ...option }, i) => (
              <div
                key={option.id}
                id={optionId(i)}
                role="option"
                aria-selected={i === current}
                ref={i === current ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                onMouseDown={(e) => e.preventDefault()} // keeps the focus in the text box
                onClick={() => onApply(option.url)}
                onMouseMove={() => i !== current && setActive(i)}
                className={`flex cursor-pointer gap-2.5 px-3 py-1.25 ${i === current ? 'bg-panel-active' : ''}`}
              >
                <Icon className="mt-0.75 size-3.5 shrink-0 text-ink-muted" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{option.label}</p>
                  {option.id !== 'typed' && (
                    <p className="truncate text-xs text-ink-muted">{option.url}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
          {message && (
            <p role="status" className="px-3 py-1 text-ink-muted">
              {message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// editor/src/components/fields/LinkForm.jsx

import { useId, useState } from 'react';
import { SearchIcon } from '@/components/icons';
import { linkOptionId, useLinkOptions } from '@/hooks/useLinkOptions';
import { useLinkTarget } from '@/hooks/useLinkTarget';
import LinkActions from './LinkActions';
import LinkOptions from './LinkOptions';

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
  const listId = useId();
  const [text, setText] = useState(url || '');
  const target = useLinkTarget(url);
  const unchanged = !!url && text.trim() === url;
  const search = useLinkOptions(unchanged ? null : text, pageId);
  const { options, current, chosen, moveCurrent } = search;

  function handleKeyDown(event) {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') moveCurrent(key === 'ArrowDown' ? 1 : -1);
    else if (key === 'Enter') {
      if (event.nativeEvent.isComposing) return;
      if (unchanged) onCancel();
      else if (chosen) onApply(chosen.url);
    } else return;
    event.preventDefault();
    event.stopPropagation(); // for React, the popup is inside of the block's card
  }

  return (
    <div className="w-100 max-w-full">
      <div className="flex h-10 items-center gap-2 pr-1.5 pl-3">
        <SearchIcon className="size-3.25 shrink-0 text-ink-muted" />
        <input
          role="combobox"
          aria-label="Page or address to link to"
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={linkOptionId(listId, current)}
          autoComplete="off"
          spellCheck={false}
          autoFocus
          onFocus={(e) => e.target.select()}
          value={text}
          placeholder="Find a page or paste a link"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-muted"
        />
        {url && <LinkActions openUrl={target.openUrl} onRemove={onRemove} />}
      </div>
      <LinkOptions id={listId} search={search} onChoose={(option) => onApply(option.url)} />
    </div>
  );
}

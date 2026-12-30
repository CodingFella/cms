// editor/src/hooks/useLinkOptions.js

import { useState } from 'react';
import { useLinkSearch } from '@/hooks/useLinkSearch';
import { toHref } from '@/utils/links';

/** The id of an option, for `aria-activedescendant` of the text box. */
export const linkOptionId = (listId, index) => (index < 0 ? undefined : `${listId}-${index}`);

/**
 * What to link to, for what is typed in a text box, and choosing from it with
 * the keyboard. LinkOptions shows it.
 *
 * @param {string|null} text - Null while there is nothing to offer
 * @param {string} [pageId]  - The page that the link is on, for suggestions
 * @returns {{ options: { id, label, url, typed?: boolean }[], current: number,
 *   message: string|null, heading: string|null, setCurrent: Function,
 *   moveCurrent: (direction: number) => void, chosen: Object|null }}
 *   current: -1 for none; chosen: what Enter picks, if anything
 */
export function useLinkOptions(text, pageId) {
  const [picked, setPicked] = useState({ text: null, index: -1 }); // by arrow key or mouse
  const words = text?.trim() ?? null;
  const href = words ? toHref(words) : null;
  // A full address isn't a page here.
  const searches = words !== null && (!href || href.startsWith('/'));
  const { pages, loading, error } = useLinkSearch(searches ? words : null, pageId);

  const options = [...pages];
  if (href && !pages.some((page) => page.url === href)) {
    options.unshift({ id: 'typed', label: `Link to ${href}`, url: href, typed: true });
  }

  // An address counts as typed. Otherwise the first page, but Enter in the empty
  // box must not pick a suggestion.
  const first = href ? options.findIndex((option) => option.url === href) : words ? 0 : -1;
  const current = Math.min(picked.text === text ? picked.index : first, options.length - 1);
  const setCurrent = (index) => setPicked({ text, index });

  let message = null;
  if (error) message = error;
  else if (searches && !loading && !options.length) {
    message = words
      ? 'No pages found. To link elsewhere, paste the full address.'
      : "Type part of a page's name.";
  }

  const option = options[current];
  return {
    options,
    current,
    message,
    heading: !words && options.length ? (pageId ? 'Nearby pages' : 'Pages') : null,
    setCurrent,
    moveCurrent(direction) {
      if (!options.length) return;
      const from = direction < 0 ? Math.max(current, 0) : current;
      setCurrent((from + direction + options.length) % options.length);
    },
    // Until the search is done, the pages are those of the text before.
    chosen: option && (!loading || option.typed) ? option : null,
  };
}

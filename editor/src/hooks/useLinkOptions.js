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
 * @param {{ text: string, level: number }[]} [headings] - Of that page, if the link can
 *   lead to one
 * @returns {{ options: { id, label, group, url?, typed?: boolean, position?, level? }[],
 *   current: number, message: string|null, setCurrent: Function,
 *   moveCurrent: (direction: number) => void, chosen: Object|null }}
 *   group: what the options of one kind are called; position: of a heading in `headings`;
 *   current: -1 for none; chosen: what Enter picks, if anything
 */
export function useLinkOptions(text, pageId, headings = []) {
  const [picked, setPicked] = useState({ text: null, index: -1 }); // by arrow key or mouse
  const words = text?.trim() ?? null;
  const href = words ? toHref(words) : null;
  // A full address isn't a page here.
  const searches = words !== null && (!href || href.startsWith('/'));
  const { pages, loading, error } = useLinkSearch(searches ? words : null, pageId);

  const wanted = words?.toLowerCase();
  const found = headings.flatMap(({ text: label, level }, position) =>
    wanted !== undefined && label.toLowerCase().includes(wanted)
      ? [{ id: `heading-${position}`, label, level, position, group: 'Headings on this page' }]
      : [],
  );
  const hasGroups = found.length > 0 || !words;
  const pagesName = !words && pageId ? 'Nearby pages' : 'Pages';
  const options = [
    ...found,
    ...pages.map((page) => ({ ...page, group: hasGroups ? pagesName : null })),
  ];
  if (href && !pages.some((page) => page.url === href)) {
    options.unshift({ id: 'typed', label: `Link to ${href}`, url: href, typed: true, group: null });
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
    setCurrent,
    moveCurrent(direction) {
      if (!options.length) return;
      const from = direction < 0 ? Math.max(current, 0) : current;
      setCurrent((from + direction + options.length) % options.length);
    },
    // Until the search is done, the pages are those of the text before.
    chosen: option && (!loading || option.typed || option.position !== undefined) ? option : null,
  };
}

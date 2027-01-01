// server/src/pipeline/headingIds.js
// Lets a link lead to a heading, such as those of a table of contents: every
// heading of a page gets an id from its own text, so nobody has to type one.

import Handlebars from 'handlebars';
import { headingText } from '../headings.js';

const HEADING = /<h([2-6])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi;

/** The id for a heading's text or HTML: "1. Who can apply?" -> "1-who-can-apply" */
export const headingSlug = (html) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&#?\w+;/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * Makes the ids of one page, in the order of its headings: the second one with the
 * same text gets a number.
 * @param {Iterable<string>} [taken] - Ids that the page has already
 * @returns {(html: string) => string} '' for text without letters or numbers
 */
export function headingSlugger(taken = []) {
  const used = new Set(taken);
  return (html) => {
    const slug = headingSlug(html);
    if (!slug) return '';
    let id = slug;
    for (let n = 2; used.has(id); n++) id = `${slug}-${n}`;
    used.add(id);
    return id;
  };
}

/** Marks the headings in the HTML of a block as its own, until addHeadingIds. */
export const tagHeadings = (html, blockId) =>
  html.replace(
    /<h([2-6])(?=[\s>])/gi,
    (tag) => `${tag} data-block="${Handlebars.escapeExpression(blockId)}"`,
  );

const TAG = /^ data-block="([^"]*)"/;

/**
 * Gives the headings below the page's title an id, unless they have one. Those that
 * are a link themselves, such as in a list of stories, only get one if it is wanted.
 * @param {string} html
 * @param {{ block: string, text: string, nth: number }[]} [wanted] - Headings that a link
 *   on the page leads to: the nth one, from 0, with that text in a block
 * @returns {{ html: string, ids: (string|undefined)[] }} `ids`: of those, in the same
 *   order. None for one that the block doesn't print
 */
export function placeHeadingIds(html, wanted = []) {
  const slug = headingSlugger([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id));
  const ids = wanted.map(() => undefined);
  const seen = new Map();

  /** The places in `wanted` that a heading is at. */
  function placesOf(block, text) {
    const key = JSON.stringify([block, text]);
    const nth = seen.get(key) ?? 0;
    seen.set(key, nth + 1);
    return wanted.flatMap((heading, i) =>
      heading.nth === nth &&
      heading.text === text &&
      Handlebars.escapeExpression(heading.block) === block
        ? [i]
        : [],
    );
  }

  const result = html.replace(HEADING, (tag, level, tagged, text) => {
    const block = tagged.match(TAG)?.[1];
    const attributes = tagged.replace(TAG, '');
    const places = block && wanted.length ? placesOf(block, headingText(text)) : [];
    const own = attributes.match(/\sid="([^"]*)"/i)?.[1];
    const isLink = /<a\s/i.test(text) && !places.length;
    const id = own ?? (isLink ? '' : slug(text));
    if (id) places.forEach((i) => (ids[i] = id));
    return `<h${level}${attributes}${id && own === undefined ? ` id="${id}"` : ''}>${text}</h${level}>`;
  });
  return { html: result, ids };
}

/** The same for HTML that nothing links into. */
export const addHeadingIds = (html) => placeHeadingIds(html).html;

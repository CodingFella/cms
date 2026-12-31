// server/src/pipeline/headingIds.js
// Lets a link lead to a heading, such as those of a table of contents: every
// heading of a page gets an id from its own text, so nobody has to type one.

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

/**
 * Gives the headings below the page's title an id, unless they have one. Those that
 * are a link themselves, such as in a list of stories, don't need any.
 */
export function addHeadingIds(html) {
  const slug = headingSlugger([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id));
  return html.replace(HEADING, (tag, level, attributes, text) => {
    const id = /\sid=/i.test(attributes) || /<a\s/i.test(text) ? '' : slug(text);
    return id ? `<h${level}${attributes} id="${id}">${text}</h${level}>` : tag;
  });
}

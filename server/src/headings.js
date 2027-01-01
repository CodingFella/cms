// server/src/headings.js
// Links to a heading of the same page, as a field of the type `url` with
// `"headings": true` can hold them. Such a link isn't an address but says which heading
// is meant, so that it still leads there when that one is moved or gets another text:
//   { block: 'blk_1', index: 2, count: 4, text: 'How to apply' }
// It was the third of four headings in that block, with this text.
// The editor imports this file, so that both always agree.

import { isContent } from './content.js';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(entity, name) {
  if (name[0] !== '#') return ENTITIES[name] ?? entity;
  const code = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}

/** The text of a heading's HTML, as visitors read it. */
export const headingText = (html) =>
  html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, decode)
    .replace(/\s+/g, ' ')
    .trim();

/** Whether a value has the form above. */
export const isHeadingLink = (value) =>
  isObject(value) &&
  typeof value.block === 'string' &&
  typeof value.text === 'string' &&
  Number.isInteger(value.index) &&
  Number.isInteger(value.count);

const inHtml = (html) =>
  [...html.matchAll(/<h([2-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/gi)].map(([, level, text]) => ({
    level: Number(level),
    text: headingText(text),
  }));

/** The headings in one value, below the page's title. */
function inValue(def, value, schemaOf) {
  if (!value) return [];
  switch (def.type) {
    case 'heading': {
      const level = Number(value.level?.[1]);
      return typeof value.text === 'string' && level > 1
        ? [{ level, text: value.text.replace(/\s+/g, ' ').trim() }]
        : [];
    }
    case 'richText':
      return typeof value === 'string' ? inHtml(value) : [];
    case 'content':
      if (!isContent(value)) return [];
      return value.flatMap(({ text, type, fields }) =>
        type === undefined ? inHtml(text) : inFields(schemaOf(type)?.fields, fields, schemaOf),
      );
    case 'list':
      return Array.isArray(value)
        ? value.flatMap((item) => inFields(def.of?.fields, item, schemaOf))
        : [];
    default:
      return [];
  }
}

const inFields = (defs = {}, values, schemaOf) =>
  Object.entries(defs).flatMap(([name, def]) => inValue(def, values?.[name], schemaOf));

/**
 * The headings of a page that a link can lead to, in order.
 * @param {{ id: string, schema: Object, fields: Object }[]} blocks
 * @param {(type: string) => Object|undefined} schemaOf - For the blocks in content fields
 * @returns {{ block: string, index: number, count: number, text: string, level: number }[]}
 */
export function headingsOf(blocks, schemaOf) {
  return blocks.flatMap(({ id, schema, fields }) => {
    const found = inFields(schema?.fields, fields, schemaOf).filter(({ text }) => text);
    return found.map((heading, index) => ({
      block: id,
      index,
      count: found.length,
      ...heading,
    }));
  });
}

/** The value to store for one of those headings. */
export const toHeadingLink = ({ block, index, count, text }) => ({ block, index, count, text });

/**
 * The heading that a link means, as it is now. The one with the same text in the same
 * block, or else anywhere on the page, if only one has it: then it was moved. Otherwise it
 * has another text, but only if the block still has as many headings as before. With more
 * or fewer there is no telling which one it is, and a wrong place is worse than an error.
 * @param {Object} link
 * @param {ReturnType<typeof headingsOf>} headings
 */
export function findHeading(link, headings) {
  const same = headings.filter(({ text }) => text === link.text);
  const own = same.filter(({ block }) => block === link.block);
  const distance = ({ index }) => Math.abs(index - link.index);
  if (own.length) return own.toSorted((a, b) => distance(a) - distance(b))[0];
  if (same.length === 1) return same[0];
  return headings.find(
    ({ block, index, count }) =>
      block === link.block && index === link.index && count === link.count,
  );
}

/**
 * The fields with each link to a heading replaced by what `change` returns for it.
 * @param {Object} defs   - Field definitions by name
 * @param {Object} values
 * @param {(link: Object, path: string) => *} change - `path`: as in validateFields
 * @returns {Object} the same object if nothing is different
 */
export function mapHeadingLinks(defs, values, change, prefix = '') {
  let next = values;
  const set = (name, value) => {
    if (value !== values[name]) next = { ...next, [name]: value };
  };
  for (const [name, def] of Object.entries(defs || {})) {
    const value = values?.[name];
    const path = `${prefix}${name}`;
    if (def.type === 'url' && def.headings && isHeadingLink(value)) set(name, change(value, path));
    else if (def.type === 'list' && Array.isArray(value)) {
      const items = value.map((item, i) =>
        isObject(item) ? mapHeadingLinks(def.of?.fields, item, change, `${path}.${i}.`) : item,
      );
      if (items.some((item, i) => item !== value[i])) set(name, items);
    }
  }
  return next;
}

/** Whether some field of a type can lead to a heading. */
export const takesHeadings = (defs) =>
  Object.values(defs || {}).some(({ headings, of }) => headings || takesHeadings(of?.fields));

/**
 * The links that lead to a heading that isn't there anymore.
 * @returns {Object.<string, string>} Messages by dotted path
 */
export function headingErrors(schema, fields, headings) {
  const errors = {};
  mapHeadingLinks(schema?.fields, fields, (link, path) => {
    if (!findHeading(link, headings)) {
      errors[path] = `The heading "${link.text}" is no longer on this page. Choose another one`;
    }
    return link;
  });
  return errors;
}

/** The links as they should be stored now, so that the next change is measured from here. */
export const refreshHeadingLinks = (schema, fields, headings) =>
  mapHeadingLinks(schema?.fields, fields, (link) => {
    const heading = findHeading(link, headings);
    if (!heading) return link;
    const now = toHeadingLink(heading);
    return Object.keys(now).every((key) => now[key] === link[key]) ? link : now;
  });

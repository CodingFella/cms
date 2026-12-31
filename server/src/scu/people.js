// server/src/scu/people.js
// The people on the web pages that import-scu.js copies: pages about one person, and
// staff with contact details on another page. Those in T4 come with import-t4.js.

import path from 'path';
import slugify from 'slugify';
import { importPhoto, LIVE, withImages } from './site.js';

const MAX_SUMMARY = 300;
const MAX_LINES = 600; // for someone without a page, whose summary is all there is
const MAX_PER_PAGE = 100; // of a people list
const MAX_HEADING = 80; // of a people list
const SUFFIX = /^(.*?),?\s+((?:Ph\.?D\.?|J\.?D\.?|M\.?B\.?A\.?|M\.?S\.?)(?:\s*['‘’]\d\d)?|['‘’]\d\d)$/;

const plain = (html) =>
  html
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** As many whole sentences as fit. */
function shorten(text, max = MAX_SUMMARY) {
  if (text.length <= max) return text;
  // A sentence ends with a sign after a word, not after an initial such as "S.J."
  const ends = [...text.matchAll(/(?<=[a-z\d]{2})[.!?]["”’]?(?=\s+["“‘]?[A-Z])/g)]
    .map((match) => match.index + match[0].length)
    .filter((end) => end <= max);
  if (ends.length) return text.slice(0, ends.at(-1));
  return `${text.slice(0, max - 3).replace(/\s+\S*$/, '')}...`;
}

/** The start of a profile's text, without lines in bold, which are its headline. */
export function summaryOf(blocks) {
  const html = blocks.map(([, { body }]) => body || '').join('');
  const lines = [...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)].map(([, line]) => line);
  const first = lines.find((line) => plain(line.replace(/<strong>[\s\S]*?<\/strong>/g, '')).length > 40);
  return first ? shorten(plain(first.replace(/^<strong>[\s\S]*?<\/strong>\s*<br\s*\/?>/, ''))) : '';
}

/** The lines of a text, whether paragraphs or line breaks, such as "Major: Biology" and "Minor: French". */
const linesOf = (html) =>
  html
    .split(/<\/p>|<br\s*\/?>/)
    .map(plain)
    .filter(Boolean)
    .join('\n');

const slugOf = (name) => slugify(name, { lower: true, strict: true });

/** The groups of staff in the blocks of a page, each person with the path of their own page below it. */
export const groupsOf = (blocks, at) =>
  blocks
    .filter(([type]) => type === 'people')
    .map(([, { items }]) => items.map((contact) => ({ contact, at: `${at}/${slugOf(contact.name)}` })));

export const peopleOf = (blocks, at) => groupsOf(blocks, at).flat();

/** Takes the heading off the end of the text before a list, so that the names go below it. */
function takeHeading(blocks) {
  const [type, fields] = blocks.at(-1) || [];
  const [found, level, text] = (type === 'rich-text-section' && fields.body.match(/<(h[23])>([^<]*)<\/\1>$/)) || [];
  if (!found || plain(text).length > MAX_HEADING) return null;
  const body = fields.body.slice(0, -found.length);
  blocks.splice(-1, 1, ...(body ? [[type, { ...fields, body }]] : []));
  return { text: plain(text), level };
}

/** How many people are next to each other, unless the live site says otherwise. */
const COLUMNS = { portraits: '2', boxed: '4' };

/**
 * The blocks of a page with a list for each group of its staff, and one instead of
 * the cards that only lead to the profiles below the page.
 * @param {Set<string>} profiles - The paths of all profiles
 */
export function withPeopleLists(blocks, at, profiles) {
  const leadsToProfiles = ([type, { items }]) =>
    type === 'cards' && items.every(({ url }) => profiles.has(url) && path.dirname(url) === at);
  const list = { section: 'self', count: 50, paging: true };
  const result = [];
  let hasProfiles = false; // their list shows all of them, so one is enough
  for (const block of blocks) {
    if (block[0] === 'people') {
      const { items } = block[1];
      const { style = 'portraits', columns = COLUMNS[style] || '1' } = items[0];
      const heading = takeHeading(result);
      const look = { style, columns, showSummary: items.some(({ text }) => text) };
      const count = Math.min(Math.max(list.count, items.length), MAX_PER_PAGE);
      result.push(['people-list', { ...(heading && { heading }), ...list, count, ...look }, ...block.slice(2)]);
    } else if (!leadsToProfiles(block)) result.push(block);
    else if (!hasProfiles) {
      hasProfiles = true;
      result.push(['people-list', { ...list, style: 'beside', columns: '1', photoSize: 'large', showSummary: true }, ...block.slice(2)]);
    }
  }
  return result;
}

/**
 * Someone as an ImportRecord (import/records.js), with their photo in the library.
 * @param {Object} person - A converted page with `profile`, or an item of a block `people`
 * @param {string} at - The path of their page
 */
export async function toPerson(person, at) {
  const { profile, title, text } = person;
  const blocks = person.blocks || (text ? [['rich-text-section', { body: text }]] : []);
  const name = title || person.name;
  const photo = profile ? profile.photo : person.photo;
  // Some alt texts are the name of the file, or start with it.
  const isFileName = photo && /\.(png|jpe?g)\b|^[a-z]+$/.test(photo.alt || '');
  const image = photo && (await importPhoto({ ...photo, alt: isFileName ? name : photo.alt }, { byName: false }));
  const [, beforeSuffix] = name.match(SUFFIX) || [];
  const words = beforeSuffix?.split(' ');
  const content = [];
  for (const block of blocks) content.push(await withImages(block, { byName: false }));
  return {
    source: `scu:${at}`,
    collection: 'person',
    path: at,
    fields: {
      title: name,
      // A student with a few lines has no more to say on a page.
      ...(text && { hasPage: false }),
      ...(words && { sortName: `${words.at(-1)}, ${words.slice(0, -1).join(' ')}` }),
      ...(image && { image }),
      summary: text ? shorten(linesOf(text), MAX_LINES) : summaryOf(blocks),
      jobTitle: (profile || person).jobTitle || '',
      email: person.email || '',
      phone: person.phone || '',
      links: person.url && !profile ? [{ label: 'Phonebook', url: new URL(person.url, LIVE).href }] : [],
    },
    blocks: content.filter(Boolean),
  };
}

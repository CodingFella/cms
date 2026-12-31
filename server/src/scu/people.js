// server/src/scu/people.js
// The people on the web pages that import-scu.js copies: pages about one person, and
// staff with contact details on another page. Those in T4 come with import-t4.js.

import path from 'path';
import slugify from 'slugify';
import { importPhoto, LIVE, withImages } from './site.js';

const MAX_SUMMARY = 300;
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
function shorten(text) {
  if (text.length <= MAX_SUMMARY) return text;
  // A sentence ends with a sign after a word, not after an initial such as "S.J."
  const ends = [...text.matchAll(/(?<=[a-z\d]{2})[.!?]["”’]?(?=\s+["“‘]?[A-Z])/g)]
    .map((match) => match.index + match[0].length)
    .filter((end) => end <= MAX_SUMMARY);
  if (ends.length) return text.slice(0, ends.at(-1));
  return `${text.slice(0, MAX_SUMMARY - 3).replace(/\s+\S*$/, '')}...`;
}

/** The start of a profile's text, without lines in bold, which are its headline. */
export function summaryOf(blocks) {
  const html = blocks.map(([, { body }]) => body || '').join('');
  const lines = [...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g)].map(([, line]) => line);
  const first = lines.find((line) => plain(line.replace(/<strong>[\s\S]*?<\/strong>/g, '')).length > 40);
  return first ? shorten(plain(first.replace(/^<strong>[\s\S]*?<\/strong>\s*<br\s*\/?>/, ''))) : '';
}

const slugOf = (name) => slugify(name, { lower: true, strict: true });

/** The staff in the blocks of a page, each with the path of their own page below it. */
export const peopleOf = (blocks, at) =>
  blocks
    .filter(([type]) => type === 'people')
    .flatMap(([, { items }]) => items.map((contact) => ({ contact, at: `${at}/${slugOf(contact.name)}` })));

/**
 * The blocks of a page with a list of people instead of its staff, and instead of
 * cards that only lead to the profiles below the page.
 * @param {Set<string>} profiles - The paths of all profiles
 */
export function withPeopleLists(blocks, at, profiles) {
  const leadsToProfiles = ([type, { items }]) =>
    type === 'cards' && items.every(({ url }) => profiles.has(url) && path.dirname(url) === at);
  const list = { section: 'self', count: 50, paging: true };
  const result = [];
  let hasList = false; // it shows all of them, so one is enough
  for (const block of blocks) {
    const isStaff = block[0] === 'people';
    if (!isStaff && !leadsToProfiles(block)) result.push(block);
    else if (!hasList) {
      hasList = true;
      const inList = isStaff && block[1].items.every((person) => person.inList);
      let look = { style: 'large', showSummary: true };
      if (isStaff) look = inList ? { style: 'list', columns: '1' } : { style: 'portraits', columns: '2' };
      result.push(['people-list', { ...list, ...look }, ...block.slice(2)]);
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
  const { profile, title, blocks = [] } = person;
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
      ...(words && { sortName: `${words.at(-1)}, ${words.slice(0, -1).join(' ')}` }),
      ...(image && { image }),
      summary: summaryOf(blocks),
      jobTitle: (profile || person).jobTitle || '',
      email: person.email || '',
      phone: person.phone || '',
      links: person.url && !profile ? [{ label: 'Phonebook', url: new URL(person.url, LIVE).href }] : [],
    },
    blocks: content.filter(Boolean),
  };
}

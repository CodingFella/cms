// server/src/scu/people.js
// The people on the web pages that import-scu.js copies: pages about one person, and
// staff with contact details on another page. Those in T4 come with import-t4.js.

import path from 'path';
import slugify from 'slugify';
import { escape } from './convert.js';
import { contactOf } from './phonebook.js';
import { fit, toDay } from './t4Map.js';
import { importPhoto, LIVE, localPath, normalize, withImages } from './site.js';

const MAX_SUMMARY = 300;
const MAX_PERSON_SUMMARY = 600;
const MAX_PER_PAGE = 100; // of a people list
const MAX_HEADING = 80; // of a people list
const SUFFIX = /^(.*?),?\s+((?:Ph\.?D\.?|J\.?D\.?|M\.?B\.?A\.?|M\.?S\.?)(?:\s*['‘’]\d\d)?|['‘’]\d\d|Class of \d{4})$/;
const ALUM = /\S, Class of \d{4}$/;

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

/** A story about what someone does since they graduated, "Ann Lee, Class of 2011", as their profile. Others stay. */
export function alumAsPerson(page) {
  const { story, ...rest } = page;
  if (!story || !ALUM.test(page.title)) return page;
  return { ...rest, story: null, profile: { photo: story.photo, jobTitle: story.subhead || '', summary: story.summary, links: [] } };
}

const slugOf = (name) => slugify(name, { lower: true, strict: true });

/** The groups of staff in the blocks of a page, each person with the path of their own page: below it, unless a list says where. */
export const groupsOf = (blocks, at) =>
  blocks
    .filter(([type]) => type === 'people')
    .map(([, { items }]) => items.map((contact) => ({ contact, at: contact.path || `${at}/${slugOf(contact.name)}` })));

/** Those of them that the page is all there is about. */
export const peopleOf = (blocks, at) => groupsOf(blocks, at).flat().filter(({ contact }) => !contact.path);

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
const COLUMNS = { round: '2', boxed: '4' };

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
      const { style = 'round', columns = COLUMNS[style] || '1' } = items[0];
      const heading = takeHeading(result);
      const look = { style, columns, showSummary: items.some(({ text }) => text) };
      const count = Math.min(Math.max(list.count, items.length), MAX_PER_PAGE);
      result.push(['people-list', { ...(heading && { heading }), ...list, count, ...look }, ...block.slice(2)]);
    } else if (!leadsToProfiles(block)) result.push(block);
    else if (!hasProfiles) {
      hasProfiles = true;
      // The photos of those with a class year are small there.
      const photoSize = block[1].items.every(({ heading }) => ALUM.test(heading?.text)) ? 'small' : 'large';
      result.push(['people-list', { ...list, style: 'beside', columns: '1', photoSize, showSummary: true }, ...block.slice(2)]);
    }
  }
  return result;
}

/**
 * The blocks of a page with one list of stories instead of cards that only lead to those
 * below the page, if there are too many for one block: that is an archive, not a selection.
 * @param {Set<string>} stories - The paths of all stories
 */
export function withStoryList(blocks, at, stories) {
  const leadsToStories = ([type, { items }]) =>
    type === 'cards' && items.every(({ url }) => stories.has(url) && path.dirname(url) === at);
  const archive = blocks.filter(leadsToStories);
  if (archive.length < 2) return blocks;
  const list = { section: 'self', style: 'beside', columns: '1', count: 20, paging: true };
  return blocks.flatMap((block) => {
    if (block === archive[0]) return [['story-list', list, ...block.slice(2)]];
    return archive.includes(block) ? [] : [block];
  });
}

/**
 * Where a story is that has no text here: the address that other pages have for the same
 * title. '' if there is none.
 * @param {string} at - Its path here
 * @param {{ html: string, url: string }[]} pages - Those of the live site
 */
export function addressElsewhere(title, at, pages) {
  for (const { html, url } of pages) {
    for (const [, href, text] of html.matchAll(/<a\s[^>]*?href="([^"]+)"[^>]*>([^<]*)<\/a>/g)) {
      if (plain(text) !== title || !URL.canParse(href, url)) continue;
      const to = normalize(new URL(href, url).href);
      if (localPath(to) !== at) return to;
    }
  }
  return '';
}

/**
 * A story as an ImportRecord (import/records.js), with its photo in the library.
 * @param {Object} page - A converted page with `story`
 * @param {string} at - Its path
 * @param {Object[]} pages - See addressElsewhere
 */
export async function toStory({ title, story, blocks }, at, pages) {
  const { photo, caption, author, date, summary, subhead } = story;
  const image = photo && (await importPhoto(photo, { byName: false }));
  const publishDate = toDay(date);
  if (!publishDate) throw new Error(`${at} has no date`);
  const content = [];
  for (const block of blocks) content.push(await withImages(block, { byName: false }));
  return {
    source: `scu:${at}`,
    collection: 'story',
    path: at,
    fields: {
      title,
      publishDate,
      summary: fit(summary, MAX_SUMMARY),
      externalUrl: blocks.length ? '' : addressElsewhere(title, at, pages),
      byline: author.replace(/^by:?\s+/i, ''),
      ...(image && { image, caption: caption || '' }),
    },
    blocks: [
      ...(subhead ? [['rich-text-section', { body: `<p class="lead">${escape(subhead)}</p>` }]] : []),
      ...content.filter(Boolean),
    ],
  };
}

/**
 * Someone as an ImportRecord (import/records.js), with their photo in the library.
 * @param {Object} person - A converted page with `profile`, or an item of a block `people`
 * @param {string} at - The path of their page
 */
export async function toPerson(person, at) {
  const { profile, title, text } = person;
  const contact = profile?.phonebookId ? await contactOf(profile.phonebookId) : person;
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
      ...(text && { hasPage: false, listText: text }),
      ...(words && { sortName: `${words.at(-1)}, ${words.slice(0, -1).join(' ')}` }),
      ...(image && { image }),
      summary: text ? '' : fit(profile?.summary || summaryOf(blocks), MAX_PERSON_SUMMARY),
      jobTitle: (profile || person).jobTitle || '',
      email: profile?.email || person.email || '',
      phone: contact.phone || '',
      ...(contact.office && { office: contact.office }),
      ...(profile?.phonebookId && { phonebookId: profile.phonebookId }),
      links: person.url && !profile ? [{ label: 'Phonebook', url: new URL(person.url, LIVE).href }] : profile?.links || [],
    },
    blocks: content.filter(Boolean),
  };
}

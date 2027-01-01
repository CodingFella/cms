// server/src/scu/t4Map.js
// Turns stories and profiles in Santa Clara's T4 into records to import.

import { DomUtils, parseDocument } from 'htmlparser2';
import { choices, elementsOf, plainText, sectionSlug } from '../import/t4Client.js';
import { readYear, splitName } from '../import/names.js';
import { today } from '../today.js';
import { convertPage } from './convert.js';

/** Content types by id. The rest of what is in a section isn't imported. */
export const TYPES = { 216: 'story', 502: 'story', 248: 'person' };

const APPROVED = 0;

// Schools that are among the topics in T4, some under another name
const DEPARTMENTS = {
  'College of Arts and Sciences': 'College of Arts and Sciences',
  CAS: 'College of Arts and Sciences',
  'Jesuit School of Theology': 'Jesuit School of Theology',
  'Leavey School of Business': 'Leavey School of Business',
  'School of Educaton and Counseling Psychology': 'School of Education and Counseling Psychology',
  'School of Education and Counseling Psychology': 'School of Education and Counseling Psychology',
  'School of Engineering': 'School of Engineering',
  'School of Law': 'School of Law',
  'University Library': 'University Library',
};

// T4 gives fields by their own names, which are not always the labels that editors
// see: "Group_23" is "Group", and "Phonebook ID" is "Phonebook ID for import".

// The parts of a profile's text and their headings, in the order of the live site
const PROFILE_TEXT = {
  'Full Description': '',
  Education: 'Education',
  'Areas of Specialization': 'Areas of Specialization',
  'Affiliations and Honors': 'Affiliations and Honors',
  Courses: 'Courses',
  Publications: 'Publications',
};

const PROFILE_LINKS = {
  URL: 'Website',
  'CV External Link': 'Curriculum vitae',
  'SSRN Link': 'SSRN',
  'Digital Commons Links': 'Digital Commons',
};

const SOCIAL_SITES = {
  facebook: 'Facebook',
  twitter: 'X (Twitter)',
  'x.com': 'X (Twitter)',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  pinterest: 'Pinterest',
  flickr: 'Flickr',
  soundcloud: 'SoundCloud',
  bsky: 'Bluesky',
  'scholar.google': 'Google Scholar',
};

// Fields that are read, and those that only say how T4 shows an item. Any other
// that is filled in is reported, so that nothing is lost unnoticed.
const TAGS = ['Primary Tag', 'SCU Tags', 'Custom Tags'];
const KNOWN = {
  story: new Set([
    ...TAGS,
    ...['Name', 'Title', 'Author Name', 'Publish Date', 'Expiry', 'Summary', 'Content', 'Image'],
    ...['Image Caption', 'More Info', 'fulltexturl', 'Hide from Search Engines'],
    ...['Author Email', 'Meta Keywords', 'Featured', 'Thumbnail Image', 'Suggest for Homepage', 'Type'],
    ...['Full text Image Position', 'Captioninfulltextimage', 'Alternatecaptiontext', 'Icon'],
    ...['Show Full Text by default', 'Enable Disqus Comments', 'ShareThis Integration'],
    ...['Enable Related Stories', 'Enable Additional Information'],
  ]),
  person: new Set([
    ...TAGS,
    ...Object.keys(PROFILE_TEXT),
    ...Object.keys(PROFILE_LINKS),
    ...['Name', 'First Name', 'Middle Name', 'Last Name', 'Suffix', 'Class year', 'Title'],
    ...['Organization', 'Group_23', 'Phonebook ID', 'Email', 'Phone', 'Location', 'Social Media'],
    ...['Summary', 'Image', 'Spotlight Image', 'fulltexturl', 'Full content display'],
  ]),
};

/** The names of filled fields that the import doesn't know. */
const unknownFields = (collection, elements) =>
  Object.entries(elements)
    .filter(([name, value]) => !KNOWN[collection].has(name) && !/^\d+:$/.test(value.trim()))
    .filter(([, value]) => value.includes('<t4') || plainText(stripTags(value)))
    .map(([name]) => name);

/** Something about an item that keeps it from being imported. */
export class SkipError extends Error {}

const isUrl = (value) => /^https?:\/\/\S+$/.test(value);
/** An address as editors type it, which may start with "www." */
const asUrl = (value) => (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(value) ? `https://${value}` : value);

/** Text that fits a field, cut between words. */
export function fit(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 3);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2)).replace(/[\s,;.]+$/, '')}...`;
}

/**
 * A date as T4 or a page has it, as "2026-05-31". One like 03/04/2026 can mean two
 * days, so only those that can't are read.
 * @returns {string|null}
 */
export function toDay(value) {
  const text = plainText(value);
  if (!text) return null;
  if (/^\d{12,13}$/.test(text)) return today(new Date(Number(text)));
  const iso = text.match(/^(\d{4})-?(\d{2})-?(\d{2})(?!\d{7})/);
  let parts = iso?.slice(1);
  const slashes = !iso && text.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/);
  if (slashes) {
    const [, a, b, year] = slashes.map(Number);
    if (a > 12) parts = [year, b, a];
    else if (b > 12 || a === b) parts = [year, a, b];
    else return null;
  }
  if (!parts) {
    const words = text.match(/[A-Z][a-z]+\.? \d{1,2},? \d{4}/)?.[0];
    const date = words && new Date(`${words} 12:00 UTC`);
    if (!date || Number.isNaN(date.getTime())) return null;
    return date.toISOString().slice(0, 10);
  }
  const day = parts.map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-');
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day) ? day : null;
}

/** The names that were chosen from a list, or the text of a plain field. */
async function namesOf(value, t4) {
  const { listId, ids } = choices(value);
  if (!listId) return plainText(value) ? [plainText(value)] : [];
  const names = await t4.list(listId);
  return ids.map((id) => plainText(names.get(id))).filter(Boolean);
}

/** The terms that stories and profiles have alike. */
async function termsOf(elements, t4) {
  const chosen = [];
  for (const name of ['Primary Tag', 'SCU Tags']) {
    chosen.push(...(await namesOf(elements[name], t4)));
  }
  const names = [...new Set(chosen)];
  return {
    topics: names.filter((name) => !DEPARTMENTS[name]),
    departments: [...new Set(names.map((name) => DEPARTMENTS[name]).filter(Boolean))],
    tags: [
      ...new Map(
        plainText(elements['Custom Tags'])
          .split(',')
          .map((tag) => tag.trim())
          .filter((tag) => tag && tag.length <= 100)
          .map((tag) => [tag.toLowerCase(), tag]),
      ).values(),
    ],
  };
}

async function isHidden(elements, t4) {
  const names = await namesOf(elements['Hide from Search Engines'], t4);
  return names.some((name) => !/^(no|false)$/i.test(name));
}

function check(item, page) {
  if (item.status === APPROVED) return;
  // T4 only gives its newest version, which nobody has approved.
  throw new SkipError(
    page
      ? `not approved in T4, but live at ${page.url}. Approve or undo its changes in T4, then import again`
      : 'not approved in T4',
  );
}

const wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

/** Leaves out a first heading that says what the summary above it does. */
function withoutSummary(blocks, summary) {
  const [first, ...rest] = blocks;
  const heading = first?.[0] === 'rich-text-section' && /^<h[2-6]>(.*?)<\/h[2-6]>/s.exec(first[1].body);
  if (!heading) return blocks;
  const known = new Set(wordsOf(summary));
  const words = wordsOf(plainText(stripTags(heading[1])));
  const same = words.filter((word) => known.has(word)).length;
  // Often a word differs, but a short heading can be a real one.
  if (words.length < 6 || same < 0.8 * Math.max(words.length, known.size)) return blocks;
  const body = first[1].body.slice(heading[0].length);
  return body ? [[first[0], { ...first[1], body }], ...rest] : rest;
}

/** A photo for shared links, which is that of the story or person. */
function sharedPhoto(html, url) {
  const tag = html.match(/<meta[^>]*property=["']og:image["'][^>]*>/i)?.[0];
  const src = plainText(tag?.match(/content=["']([^"']+)/i)?.[1]);
  try {
    return src ? new URL(src, url).href : null;
  } catch {
    return null;
  }
}

/** The photo on a profile's page, which comes before its text. */
function profilePhoto(html, url) {
  const main = html.slice(Math.max(0, html.indexOf('<main')));
  const img = DomUtils.findOne(
    (n) => n.name === 'img' && !!n.attribs.src,
    parseDocument(main).children,
    true,
  );
  return img ? new URL(img.attribs.src, url).href : null;
}

/**
 * Where the live page of an item may be, the likeliest first.
 * @param {Object} elements
 * @param {{ url: string, isProfile?: boolean }} section - isProfile: it is the
 *   page of one person. T4 has another address for them, but nothing is there
 * @param {string} base - The live site
 */
export function addressesOf(collection, elements, section, base) {
  const given = plainText(elements.fulltexturl);
  const urls = [];
  if (section.isProfile) urls.push(section.url);
  if (/^(https?:\/)?\/\S+$/.test(given)) urls.push(given);
  if (collection === 'story') urls.push(`${section.url}${sectionSlug(elements.Title || '')}.html`);
  return [...new Set(urls.map((url) => new URL(url, base).href))];
}

/**
 * @param {Object} item - As T4 has it
 * @param {Object} from
 * @param {Object} from.t4
 * @param {{ url: string, html: string }|null} from.page - Its live page
 * @param {(url: string) => string} from.linkTo
 * @returns {Promise<Object>} Fields, terms and blocks as in ImportRecord, with
 *   `photo` ({ url, alt }), `notes` about what couldn't be read, and `unknown`, the
 *   fields that nothing was done with
 */
export async function toStory(item, { t4, page, linkTo }) {
  check(item, page);
  const elements = elementsOf(item);
  const notes = [];
  const more = plainText(elements['More Info']);
  if (!page && !isUrl(more)) throw new SkipError('has no page on the live site');

  const live = page && convertPage(page.html, page.url, linkTo, { asRecord: true });
  const summary = plainText(stripTags(elements.Summary));
  const blocks = live?.story ? withoutSummary(live.blocks, summary) : [];
  if (page && !live.story) notes.push('its page is not laid out like a story, so it has no text');

  const title = plainText(elements.Title || item.name);
  if (!title) throw new SkipError('has no title');

  let publishDate = toDay(elements['Publish Date']) || toDay(live?.story?.date);
  if (!publishDate) {
    publishDate = today(new Date(item.lastModified || Date.now()));
    notes.push(`no readable publish date ("${plainText(elements['Publish Date'])}"), used that of the last change`);
  }
  const endDate = toDay(elements.Expiry);
  if (plainText(elements.Expiry) && !endDate) notes.push(`unreadable expiry "${plainText(elements.Expiry)}"`);

  if (isUrl(more) && blocks.length && !JSON.stringify(blocks).includes(more)) {
    blocks.push(['rich-text-section', { body: `<p><a href="${more.replace(/"/g, '%22')}">More information</a></p>` }]);
  }
  const shared = page && elements.Image && sharedPhoto(page.html, page.url);
  const photo = live?.story?.photo || (shared ? { url: shared, alt: '' } : null);
  const author = plainText(elements['Author Name']) || live?.story?.author || '';

  return {
    fields: {
      title,
      publishDate,
      endDate: endDate || '',
      summary: fit(summary, 300),
      caption: photo ? fit(live?.story?.caption || plainText(elements['Image Caption']), 300) : '',
      byline: fit(author.replace(/^by:?\s+/i, ''), 200),
      externalUrl: !blocks.length && isUrl(more) ? more : '',
      hideFromSearch: await isHidden(elements, t4),
    },
    terms: await termsOf(elements, t4),
    blocks,
    photo,
    notes,
    unknown: unknownFields('story', elements),
  };
}

const stripTags = (html) => String(html || '').replace(/<[^>]*>/g, ' ');

/**
 * T4's own tags in rich text. Its links and photos can't be looked up by address,
 * so links become plain text.
 */
function withoutT4Tags(html, notes) {
  return String(html || '')
    .replace(/<a\b[^>]*href=["']<t4[^>]*>["'][^>]*>([\s\S]*?)<\/a>/gi, (_, text) => {
      notes.push(`link lost: "${plainText(stripTags(text))}"`);
      return text;
    })
    .replace(/<t4\b[^>]*>/gi, (tag) => {
      notes.push(`left out ${tag}`);
      return '';
    });
}

/** Text without HTML, such as a list of degrees, has a line for each. */
const linesToHtml = (value) =>
  /<\w/.test(value)
    ? value
    : value
        .split(/\r?\n|\r|&#1[03];/)
        .map((line) => `<p>${line}</p>`)
        .join('');

function linksOf(elements) {
  const links = Object.entries(PROFILE_LINKS).map(([name, label]) => ({
    label,
    url: asUrl(plainText(elements[name])),
  }));
  for (const part of plainText(elements['Social Media']).split(/[,\s]+/)) {
    const url = asUrl(part);
    if (!isUrl(url)) continue;
    const { hostname } = new URL(url);
    const site = Object.keys(SOCIAL_SITES).find((name) => hostname.includes(name));
    links.push({ label: SOCIAL_SITES[site] || hostname.replace(/^www\./, ''), url });
  }
  return links.filter(({ url }) => isUrl(url)).slice(0, 12);
}

/** See toStory. */
export async function toPerson(item, { t4, page, linkTo }) {
  check(item, page);
  if (!page) throw new SkipError('has no page on the live site');
  const elements = elementsOf(item);
  const notes = [];
  const text = (name) => plainText(stripTags(elements[name]));

  const [first, middle, last] = ['First Name', 'Middle Name', 'Last Name'].map(text);
  const name = [first, middle, last].filter(Boolean).join(' ');
  if (!name) throw new SkipError('has no name');

  const parts = splitName(name);
  const classYear = readYear(text('Class year')) || parts.classYear;
  if (text('Class year') && !classYear) notes.push(`unreadable class year "${text('Class year')}"`);
  const suffix = [parts.suffix, text('Suffix')].filter(Boolean).join(', ');

  const html = Object.entries(PROFILE_TEXT)
    .map(([field, heading]) => {
      const body = linesToHtml(withoutT4Tags(elements[field], notes));
      if (!plainText(stripTags(body))) return '';
      return `${heading && `<h2>${heading}</h2>`}<div>${body}</div>`;
    })
    .join('');
  const { blocks } = convertPage(`<main>${html}</main>`, page.url, linkTo);

  const email = text('Email');
  const hasEmail = /^[^\s@]+@[^\s@]+$/.test(email);
  if (email && !hasEmail) notes.push(`"${email}" is not an email address`);
  const photo =
    (elements.Image || elements['Spotlight Image']) && profilePhoto(page.html, page.url);

  return {
    fields: {
      title: parts.title,
      prefix: parts.prefix || '',
      suffix,
      ...(classYear && { classYear }),
      // Only where the last word isn't the last name
      sortName:
        last.includes(' ') && parts.title.endsWith(last)
          ? `${last}, ${[first, middle].filter(Boolean).join(' ')}`
          : '',
      jobTitle: fit([text('Title'), text('Organization')].filter(Boolean).join(', '), 200),
      positions: [],
      summary: fit(text('Summary'), 300),
      email: hasEmail ? email : '',
      phone: fit(text('Phone'), 40),
      office: fit(text('Location'), 120),
      links: linksOf(elements),
      phonebookId: text('Phonebook ID').toLowerCase(),
    },
    terms: { ...(await termsOf(elements, t4)), groups: await namesOf(elements.Group_23, t4) },
    blocks,
    photo: photo ? { url: photo, alt: name } : null,
    notes,
    unknown: unknownFields('person', elements),
  };
}

// server/src/scu/t4Map.js
// Turns stories and profiles in Santa Clara's T4 into records to import.

import { choices, elementsOf, plainText, sectionSlug } from '../import/t4Client.js';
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

// The parts of a profile's text, in the order of the live site
const PROFILE_TEXT = [
  'Biography',
  'Education',
  'Areas of Expertise',
  'Courses',
  'Awards and Honors',
  'Selected Publications',
  'Selected Creative Works',
  'Talks and Presentations',
  'In the News',
  'Services and Affiliations',
];

const PROFILE_LINKS = {
  'Professional Website Link': 'Website',
  'CV External Link': 'Curriculum vitae',
  'Google Scholar': 'Google Scholar',
  LinkedIn: 'LinkedIn',
  SSRN: 'SSRN',
  'Digital Commons': 'Digital Commons',
};

/** Something about an item that keeps it from being imported. */
export class SkipError extends Error {}

const isUrl = (value) => /^https?:\/\/\S+$/.test(value);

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
  for (const name of ['Primary Tag', 'SCU Tags', 'UMC Story Tags', 'Tags']) {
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

function check(item) {
  if (item.status !== APPROVED) throw new SkipError('not approved in T4');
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

/**
 * Where the live page of an item may be, the likeliest first.
 * @param {Object} elements
 * @param {{ url: string }} section
 * @param {string} base - The live site
 */
export function addressesOf(collection, elements, section, base) {
  const given = plainText(elements.fulltexturl);
  const urls = [];
  if (/^(https?:\/)?\/\S+$/.test(given)) urls.push(new URL(given, base).href);
  // A profile has a section of its own.
  if (collection === 'person') urls.push(new URL(section.url, base).href);
  else urls.push(new URL(`${section.url}${sectionSlug(elements.Title || '')}.html`, base).href);
  return [...new Set(urls)];
}

/**
 * @param {Object} item - As T4 has it
 * @param {Object} from
 * @param {Object} from.t4
 * @param {{ url: string, html: string }|null} from.page - Its live page
 * @param {(url: string) => string} from.linkTo
 * @returns {Promise<Object>} Fields, terms and blocks as in ImportRecord, with
 *   `photo` ({ url, alt }) and `notes` about what couldn't be read
 */
export async function toStory(item, { t4, page, linkTo }) {
  check(item);
  const elements = elementsOf(item);
  const notes = [];
  const more = plainText(elements['More Info']);
  if (!page && !isUrl(more)) throw new SkipError('has no page on the live site');

  const live = page && convertPage(page.html, page.url, linkTo, { asRecord: true });
  const blocks = live?.story ? live.blocks : [];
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
      summary: fit(plainText(stripTags(elements.Summary)), 300),
      caption: photo ? fit(live?.story?.caption || plainText(elements['Image Caption']), 300) : '',
      byline: fit(author.replace(/^by:?\s+/i, ''), 200),
      externalUrl: !blocks.length && isUrl(more) ? more : '',
      hideFromSearch: await isHidden(elements, t4),
    },
    terms: await termsOf(elements, t4),
    blocks,
    photo,
    notes,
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

/** See toStory. */
export async function toPerson(item, { t4, page, linkTo }) {
  check(item);
  if (!page) throw new SkipError('has no page on the live site');
  const elements = elementsOf(item);
  const notes = [];
  const text = (name) => plainText(stripTags(elements[name]));

  const [first, middle, last] = ['First Name', 'Middle Name', 'Last Name'].map(text);
  const prefix = (await namesOf(elements.Prefix, t4))[0] || '';
  const suffix = text('Suffix');
  const title = [first, middle, last].filter(Boolean).join(' ') + (suffix ? `, ${suffix}` : '');
  if (!title) throw new SkipError('has no name');

  const html = PROFILE_TEXT.map((name) => {
    const body = withoutT4Tags(elements[name], notes);
    return plainText(stripTags(body)) && `<h2>${name}</h2><div>${body}</div>`;
  }).join('');
  const { blocks } = convertPage(`<main>${html}</main>`, page.url, linkTo);

  const links = Object.entries(PROFILE_LINKS)
    .map(([name, label]) => ({ label, url: text(name) }))
    .filter(({ url }) => isUrl(url));
  if (elements.CV && !text('CV External Link')) notes.push('has a CV file, which is not imported');

  const terms = await termsOf(elements, t4);
  const departments = await namesOf(elements['Department/Office'], t4);
  const other = await namesOf(elements['Additional Department/Office'], t4);
  const additional = text('Additional Title');
  const shared = elements.Image && sharedPhoto(page.html, page.url);
  const email = text('Email');
  if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) notes.push(`"${email}" is not an email address`);

  return {
    fields: {
      title,
      // Only where the last word isn't the last name
      sortName:
        last && (suffix || last.includes(' '))
          ? `${last}, ${[first, middle].filter(Boolean).join(' ')}`
          : '',
      pronouns: fit((await namesOf(elements.Pronouns, t4)).join(', '), 40),
      jobTitle: fit(text('Title'), 200),
      positions: additional ? [{ title: additional, department: other[0] || '' }] : [],
      summary: fit(text('Summary description'), 300),
      email: /^[^\s@]+@[^\s@]+$/.test(email) ? email : '',
      phone: fit(text('Phone'), 40),
      office: fit(text('Location'), 120),
      links,
      phonebookId: text('Phonebook ID for import'),
      hideFromSearch: await isHidden(elements, t4),
    },
    terms: {
      ...terms,
      departments: [...new Set([...departments, ...other, ...terms.departments])].map(
        (name) => DEPARTMENTS[name] || name,
      ),
      groups: await namesOf(elements.Group, t4),
    },
    blocks,
    photo: shared ? { url: shared, alt: [prefix, title].filter(Boolean).join(' ') } : null,
    notes,
  };
}

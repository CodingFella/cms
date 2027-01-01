// server/src/scu/storyFeeds.js
// Lists of stories with numbered pages on the live site. Its HTML only has the first page;
// a script gets the others from a JSON file, and so does this.

import path from 'path';
import { DomUtils, parseDocument } from 'htmlparser2';
import { storyAt } from '../wordpress.js';
import { convertPage } from './convert.js';
import { toDay } from './t4Map.js';
import { LIVE, localPath, normalize } from './site.js';

export const NEWS = 'https://news.scu.edu';
// Shorter pages are teasers, such as the two stories on the page of a department, which
// editors picked there with a tag.
const MIN_PER_PAGE = 5;

const FEED = /\/media\/scuedu\/json-assets\/stories-(\d+-\d+)-public\.json/g;
const feeds = new Map();

/** @returns {{ url: string, title: string, summary: string, photo: Object|null }} */
function readItem({ out }) {
  const all = (test) => DomUtils.findAll(test, parseDocument(out).children);
  const text = (node) => (node ? DomUtils.textContent(node).replace(/\s+/g, ' ').trim() : '');
  const link = all((n) => n.name === 'a' && text(n))[0];
  const img = all((n) => n.name === 'img')[0];
  return {
    url: link ? normalize(new URL(link.attribs.href, LIVE).href) : '',
    title: text(link),
    summary: text(all((n) => n.name === 'p')[0]),
    photo: img?.attribs.src ? { url: new URL(img.attribs.src, LIVE).href, alt: img.attribs.alt || '' } : null,
  };
}

/** Gets the lists that a page has, once each. Without one, only its first page is known. */
export async function loadFeeds(html) {
  for (const [file, id] of html.matchAll(FEED)) {
    if (feeds.has(id)) continue;
    try {
      const res = await fetch(LIVE + file);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      addFeed(id, await res.json());
    } catch (err) {
      console.warn(`Skipped the list ${file}: ${err.message}`);
    }
  }
}

export const addFeed = (id, { rowspp, stories }) =>
  feeds.set(id, { perPage: Number(rowspp), items: stories.map(readItem).filter(({ url }) => url) });

/** The lists of a page that were loaded. */
export const feedsIn = (html) =>
  [...new Set([...html.matchAll(FEED)].map(([, id]) => id))].map((id) => feeds.get(id)).filter(Boolean);

/** Where the stories of a page's lists are. */
export const feedLinks = (html) => feedsIn(html).flatMap(({ items }) => items.map(({ url }) => url));

/**
 * The blocks of a news page with a story list instead of the cards for the first page of its
 * archive. Others stay: lists that have no story from below the page, and pages with two
 * lists, which T4 tells apart in ways that we can't.
 * @param {string} [department] - Whose page it is, as the id of a term; otherwise the list goes by section
 * @returns {{ blocks: [string, Object][], archive: { folder: string, items: Object[] }|null }}
 *   archive: where its stories are, and all of them
 */
export function withArchive(blocks, at, html, { linkTo, department }) {
  const lists = feedsIn(html);
  const [feed] = lists;
  const same = { blocks, archive: null };
  if (lists.length !== 1 || feed.perPage < MIN_PER_PAGE || feed.items.length <= feed.perPage) return same;
  const own = feed.items.find(({ url }) => url.startsWith(`${LIVE}/`) && localPath(url).startsWith(`${at}/`));
  const urls = new Set(feed.items.map(({ url }) => linkTo(url)));
  const isPart = ([type, { items }]) => type === 'cards' && items.every(({ url }) => urls.has(url));
  const first = own && blocks.find(isPart);
  if (!first) return same;
  const list = {
    ...(department ? { departments: [department] } : { section: 'self' }),
    style: 'beside',
    columns: '1',
    count: feed.perPage,
    paging: true,
  };
  return {
    blocks: blocks.flatMap((block) => {
      if (block === first) return [['story-list', list, ...block.slice(2)]];
      return isPart(block) ? [] : [block];
    }),
    archive: { folder: path.dirname(localPath(own.url)), items: feed.items },
  };
}

/**
 * What is known about a story that isn't here: where it is now, because many addresses
 * redirect to the news site, and its date.
 */
async function lookUp(url) {
  const res = await fetch(url).catch(() => null);
  const to = res?.ok ? res.url : url;
  if (to.startsWith(`${NEWS}/`)) {
    const story = await storyAt(NEWS, to).catch(() => null);
    return { url: to, date: story?.date, summary: story?.summary };
  }
  const page = res?.ok && /^https:\/\/www\.scu\.edu\//.test(to) && convertPage(await res.text(), to, (link) => link, { asRecord: true });
  return { url: to, date: page?.story && toDay(page.story.date) };
}

/**
 * Stories of an archive that are on other sites, as the start of records (people.js).
 * The archive is sorted by date, so one without a date gets that of the one before it.
 * @param {Object[]} items - The whole archive
 * @param {(item: Object) => string|null} dateHere - The date of a story that is here, or null
 */
export async function storiesElsewhere(items, dateHere) {
  const found = [];
  let before = null;
  for (const item of items) {
    const date = dateHere(item);
    if (date) {
      before = date;
      continue;
    }
    const about = await lookUp(item.url);
    const day = about.date || before;
    if (!day) {
      console.warn(`Skipped ${item.url}: it has no date`);
      continue;
    }
    before = day;
    found.push({ ...item, url: about.url, date: day, summary: item.summary || about.summary || '' });
  }
  return found;
}

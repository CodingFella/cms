// server/src/wordpress.js
// Reads the stories of a WordPress site through its public API. It only ever reads.

import { DomUtils, parseDocument } from 'htmlparser2';

const TIMEOUT = 10_000;
const MAX_SUMMARY = 300; // of a story here
const FIELDS = '_embed=wp:featuredmedia&_fields=link,title,date,modified,excerpt,yoast_head_json.description,_links,_embedded';

/** WordPress sends names, titles and excerpts as HTML. */
const plainText = (html = '') => DomUtils.textContent(parseDocument(html)).replace(/\s+/g, ' ').trim();

/** Whether every quotation in a text is closed, going by curly quotes. */
const isClosed = (text) => text.split('“').length === text.split('”').length;

/**
 * An excerpt as a summary. One that WordPress made by itself stops in the middle of a
 * sentence, so only whole ones stay, if there are any.
 */
export function summaryFrom(html) {
  const text = plainText(html);
  const cut = text.replace(/\s*\[(…|\.\.\.)\]$/, '');
  if (cut === text && text.length <= MAX_SUMMARY) return text;
  // A sentence ends with a sign after a word, not after an initial such as "S.J."
  const ends = [...cut.matchAll(/(?<=[a-z\d]{2}["”’)]?)[.!?]["”’]?(?=\s+["“‘]?[A-Z]|$)/g)]
    .map((match) => match.index + match[0].length)
    .filter((end) => end <= MAX_SUMMARY && isClosed(cut.slice(0, end)));
  if (ends.length) return cut.slice(0, ends.at(-1));
  return `${cut.slice(0, MAX_SUMMARY - 3).replace(/[\s,;]+\S*$/, '')}...`;
}

/**
 * @typedef {Object} NewsStory
 * @property {string} url
 * @property {string} title
 * @property {string} date - A day, such as "2026-09-04"
 * @property {string} modified - When it was last changed
 * @property {string} summary - See also readSummary
 * @property {{ url: string, alt: string }|null} photo
 * @property {string|null} thumbnail - Address of a small copy of the photo
 */

/** @returns {NewsStory} */
function toStory({ link, title, date, modified, excerpt, yoast_head_json: seo, _embedded: embedded = {} }) {
  const media = embedded['wp:featuredmedia']?.[0];
  const sizes = media?.media_details?.sizes || {};
  return {
    url: link,
    title: plainText(title?.rendered),
    date: String(date).slice(0, 10),
    modified: modified || '',
    // What someone wrote for search engines is better than an excerpt, but few have it.
    summary: summaryFrom(seo?.description || excerpt?.rendered),
    photo: media?.source_url ? { url: media.source_url, alt: media.alt_text || '' } : null,
    thumbnail: (sizes.thumbnail || sizes.medium)?.source_url || media?.source_url || null,
  };
}

// The line below the headline of news.scu.edu, which its API doesn't have.
const BELOW_HEADLINE = 'post_title_excerpt';

/** The summary of a story that its own page shows, or else the one from the API. */
export async function readSummary({ url, summary }) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`${url} answered with HTTP ${res.status}`);
  const line = DomUtils.getElementById(BELOW_HEADLINE, parseDocument(await res.text()).children);
  return (line && summaryFrom(DomUtils.getInnerHTML(line))) || summary;
}

async function load(site, params) {
  const url = new URL('/wp-json/wp/v2/posts', site);
  const res = await fetch(`${url}?${new URLSearchParams(params)}&${FIELDS}`, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`${url.hostname} answered with HTTP ${res.status}`);
  return (await res.json()).map(toStory);
}

/** The stories that fit some words best, or the latest without any. */
export const findStories = (site, { search = '', limit = 10 } = {}) =>
  load(site, { per_page: limit, ...(search.trim() && { search: search.trim(), orderby: 'relevance' }) });

export const isOnSite = (site, url) => URL.canParse(url) && new URL(url).origin === new URL(site).origin;

const PER_REQUEST = 50;
// Like WordPress, which also finds a story when its address has two dashes in a row.
const slugIn = (url) => new URL(url).pathname.split('/').filter(Boolean).at(-1)?.replace(/-+/g, '-');

/**
 * The stories at some addresses of that site.
 * @returns {Promise<Map<string, NewsStory>>} By address; those that aren't there are left out
 */
export async function storiesAt(site, urls) {
  const bySlug = new Map();
  const slugs = [...new Set(urls.filter((url) => isOnSite(site, url)).map(slugIn).filter(Boolean))];
  for (let i = 0; i < slugs.length; i += PER_REQUEST) {
    const slug = slugs.slice(i, i + PER_REQUEST).join(',');
    for (const story of await load(site, { slug, per_page: PER_REQUEST })) bySlug.set(slugIn(story.url), story);
  }
  return new Map(
    urls.filter((url) => isOnSite(site, url) && bySlug.has(slugIn(url))).map((url) => [url, bySlug.get(slugIn(url))]),
  );
}

/** The story at an address of that site, or null if it has none there. */
export const storyAt = async (site, url) => (await storiesAt(site, [url])).get(url) || null;

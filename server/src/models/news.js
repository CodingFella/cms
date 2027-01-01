// server/src/models/news.js
// Stories of the university's news site in lists here: each is a story whose full text stays there.

import { all, get, run, transaction } from '../db/index.js';
import { isOnSite, readSummary, storiesAt, storyAt } from '../wordpress.js';
import { createEntry, getEntry } from './entries.js';
import { createMedia, MAX_ALT_LENGTH, updateMediaAlt } from './media.js';
import { NEWS_FIELDS, newsCopyOf, rememberNewsCopy } from './newsCopies.js';
import { indexRecord } from './records.js';

const nameIn = (url) => url.replace(/[?#].*$/, '').split('/').filter(Boolean).at(-1)?.replace(/\.html$/, '').replace(/-+/g, '-');

/**
 * The stories here that lead to some addresses. Older ones have an address that only
 * redirects to the news site, so this goes by the last part of it.
 * @param {string[]} urls
 * @returns {Map<string, string>} Ids by address
 */
export function storiesHere(urls) {
  const rows = all(
    `SELECT id, json_extract(fields, '$.externalUrl') AS url FROM entries
     WHERE collection = 'story' AND deleted_at IS NULL AND json_extract(fields, '$.externalUrl') <> ''`,
  );
  const byName = new Map(rows.map(({ id, url }) => [nameIn(url), id]));
  return new Map(urls.filter((url) => byName.has(nameIn(url))).map((url) => [url, byName.get(nameIn(url))]));
}

/** The department whose page is the nearest one above, as the id of its term. */
function departmentAbove(pageId) {
  for (let id = pageId; id; id = getEntry(id)?.parent_id) {
    const term = get("SELECT id FROM terms WHERE taxonomy = 'departments' AND page_id = ?", [id]);
    if (term) return term.id;
  }
  return null;
}

/** The photo in the media library. A story is worth having without one too. */
async function savePhoto({ url, alt }) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    const media = await createMedia({ bytes, filename: decodeURIComponent(new URL(url).pathname.split('/').at(-1)) });
    if (alt) updateMediaAlt(media.id, alt.slice(0, MAX_ALT_LENGTH));
    return media.id;
  } catch (err) {
    console.warn(`Skipped the photo ${url}: ${err.message}`);
    return null;
  }
}

/** Why a story can't be added, in words for the editor. */
export class NewsError extends Error {
  name = 'NewsError';
}

/**
 * Adds a story of the news site as a draft.
 * @param {string} site - Address of the news site
 * @param {{ url: string, parentId: string }} story - Its address there, and the section here
 * @returns {Promise<import('./entries.js').Entry>}
 */
export async function addNewsStory(site, { url, parentId }) {
  if (storiesHere([url]).size) throw new NewsError('This story is here already');
  const section = getEntry(parentId);
  if (section?.entry_type !== 'page' || section.collection) throw new NewsError('Choose a section');
  const story = await storyAt(site, url);
  if (!story) throw new NewsError('The news site no longer has this story');
  const image = story.photo && (await savePhoto(story.photo));
  const department = departmentAbove(parentId);
  const { id } = createEntry({
    contentType: 'story',
    validate: false,
    fields: {
      title: story.title,
      parent: parentId,
      publishDate: story.date,
      summary: await readSummary(story),
      externalUrl: story.url,
      ...(image && { image }),
      ...(department && { departments: [department] }),
      body: [],
    },
  });
  const isComplete = !!image || !story.photo;
  rememberNewsCopy(id, {
    url: story.url,
    photo: image ? story.photo.url : null,
    modified: isComplete ? story.modified : null, // or the next sync tries the photo again
  });
  return getEntry(id);
}

/**
 * Writes what the news site says into an entry: the draft, the live version and the
 * history, as with a renamed term. So it is live at once, and doesn't look edited here.
 */
const writeFields = transaction((id, url, values) => {
  for (const [table, owner] of [['entries', 'id'], ['revisions', 'entry_id']]) {
    const rows = all(
      `SELECT id, fields FROM ${table} WHERE ${owner} = ? AND json_extract(fields, '$.externalUrl') = ?`,
      [id, url],
    );
    for (const row of rows) {
      const fields = JSON.stringify({ ...JSON.parse(row.fields), ...values });
      if (fields !== row.fields) run(`UPDATE ${table} SET fields = ? WHERE id = ?`, [fields, row.id]);
    }
  }
  indexRecord(id);
});

/** Makes an entry the same as its story on the news site. */
async function follow(entry, story) {
  const url = entry.fields.externalUrl;
  const copy = newsCopyOf(entry);
  if (copy && copy.modified === story.modified) return;
  let { modified } = story;
  let photo = copy?.photo ?? null;
  const values = { title: story.title, publishDate: story.date, summary: await readSummary(story), caption: '' };
  if (story.photo && story.photo.url !== photo) {
    const image = await savePhoto(story.photo);
    if (image) {
      values.image = image;
      photo = story.photo.url;
    } else {
      modified = null; // tries again next time
    }
  } else if (!story.photo && photo) {
    values.image = '';
    photo = null;
  }
  // Getting the photo takes a while, in which the entry can have changed.
  if (getEntry(entry.id)?.fields.externalUrl !== url) return;
  writeFields(entry.id, url, values);
  rememberNewsCopy(entry.id, { url, photo, modified });
}

/**
 * Brings all stories here that lead to the news site up to date with it, but not one with
 * a text of its own: that would be out of reach.
 */
export async function syncNews(site) {
  const ids = all(
    `SELECT id FROM entries WHERE collection = 'story' AND deleted_at IS NULL
       AND instr(json_extract(fields, '$.externalUrl'), ?) = 1
       AND coalesce(json_array_length(fields, '$.body'), 0) = 0`,
    [`${new URL(site).origin}/`],
  );
  const entries = ids.map(({ id }) => getEntry(id));
  const stories = await storiesAt(site, entries.map(({ fields }) => fields.externalUrl));
  for (const entry of entries) {
    const story = stories.get(entry.fields.externalUrl);
    if (!story?.title) continue;
    // One that fails doesn't keep the others from it.
    await follow(entry, story).catch((err) => console.warn(`Could not update ${story.url}: ${err.message}`));
  }
}

/** Does that now, and then every hour. */
export function startNewsSync(site) {
  const sync = () => syncNews(site).catch((err) => console.warn(`No news from ${site}: ${err.message}`));
  sync();
  setInterval(sync, 60 * 60 * 1000).unref();
}

/** The fields to save for an entry, without changes to what the news site decides. */
export function keepNewsFields(entry, fields) {
  if (!entry || !fields || !newsCopyOf(entry)) return fields;
  return { ...fields, ...Object.fromEntries(NEWS_FIELDS.map((name) => [name, entry.fields[name]])) };
}

/** An entry that was just saved, filled in if its link leads to the news site since then. */
export async function withNews(site, entry) {
  if (!site || entry?.collection !== 'story' || newsCopyOf(entry)) return entry;
  const url = entry.fields.externalUrl;
  if (!isOnSite(site, url) || entry.fields.body?.length) return entry;
  try {
    const story = await storyAt(site, url);
    if (story?.title) await follow(entry, story);
  } catch (err) {
    console.warn(`Could not fill in ${url}: ${err.message}`);
  }
  return getEntry(entry.id);
}

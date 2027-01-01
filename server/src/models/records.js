// server/src/models/records.js
// Records: stories, people, policies and programs. They are pages, but in lists instead of the page
// tree. Their content types have `"collection": true`.

import { all, get, run } from '../db/index.js';
import { getType, getTypeById } from '../types/registry.js';
import { today } from '../today.js';
import { asLive, getEntry } from './entries.js';
import { newsCopyOf } from './newsCopies.js';
import { indexTerms, termsFrom } from './terms.js';

const day = (value) => (typeof value === 'string' ? value.slice(0, 10) : '');

// Behind a last name, but not one: "Seymour Jr., Derik"
const GENERATION = /^(Jr|Sr)\.?$|^(II|III|IV)$/;

/**
 * What to sort by name: "Lin, Jacob" for "Jacob Lin", unless it is given. Only
 * types with the field `sortName` are names of people; others go by their title, or
 * the one they have in lists.
 */
function sortNameOf(collection, { title, sortName, listTitle }) {
  if (!getType(collection)?.schema.fields.sortName) return (listTitle || title || '').trim();
  if (sortName?.trim()) return sortName.trim();
  const words = (title || '').trim().split(/\s+/);
  const last = words.splice(words.length > 2 && GENERATION.test(words.at(-1)) ? -2 : -1).join(' ');
  return words.length ? `${last}, ${words.join(' ')}` : last;
}

/**
 * Work out anew what lists find an entry by. Call it whenever an entry's draft or
 * approved revision has changed.
 */
export function indexRecord(id) {
  indexTerms(id);
  const row = get(
    `SELECT entries.collection, entries.fields, revisions.fields AS live_fields FROM entries
     LEFT JOIN revisions ON revisions.id = approved_revision_id WHERE entries.id = ?`,
    [id],
  );
  if (!row.collection) return;
  for (const [live, json] of [[0, row.fields], [1, row.live_fields]]) {
    if (!json) continue;
    const fields = JSON.parse(json);
    run(
      `INSERT OR REPLACE INTO record_index
         (entry_id, live, collection, title, sort_name, publish_date, end_date, class_year)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        live,
        row.collection,
        fields.title || '',
        sortNameOf(row.collection, fields),
        day(fields.publishDate),
        day(fields.endDate),
        fields.classYear || null,
      ],
    );
  }
}

/** Whether a record's publish date is still to come, so that visitors can't see it. */
export const isScheduled = ({ collection, fields }) =>
  !!collection && day(fields.publishDate) > today();

/**
 * Whether a story is on another site only: it has a link to it, and no text here.
 */
export const isElsewhere = ({ collection, fields }) =>
  !!collection && !!fields.externalUrl && !fields.body?.length;

/**
 * Whether an entry has a page of its own. What is in lists only has a path too, but nothing
 * may link to it. That goes for a person without `hasPage`, a story on another site, and for
 * all entries of a type with `"listOnly": true`, such as programs.
 */
export const hasOwnPage = (entry) =>
  !entry.collection ||
  (entry.fields.hasPage !== false &&
    !getType(entry.collection)?.schema.listOnly &&
    !isElsewhere(entry) &&
    !newsCopyOf(entry));

/** The publish date of a record's published version, if that is still to come. */
export const scheduledFor = (id) =>
  get('SELECT publish_date AS day FROM record_index WHERE entry_id = ? AND live = 1 AND publish_date > ?', [
    id,
    today(),
  ])?.day;

const ORDER = {
  newest: 'r.publish_date DESC, e.created_at DESC, e.rowid DESC',
  name: 'r.sort_name COLLATE NOCASE, r.title COLLATE NOCASE, e.rowid',
  edited: 'e.updated_at DESC, e.rowid DESC',
};

const PENDING = `(e.status = 'pending' OR EXISTS (
  SELECT 1 FROM entries block WHERE block.parent_id = e.id
    AND block.entry_type IN ('block', 'container')
    AND block.status = 'pending' AND block.deleted_at IS NULL))`;

const STATUS = {
  published: `e.approved_revision_id IS NOT NULL AND NOT ${PENDING}`,
  modified: `e.approved_revision_id IS NOT NULL AND ${PENDING}`,
  unpublished: 'e.approved_revision_id IS NULL',
};

const FULL_STORY = "coalesce(json_extract(e.fields, '$.externalUrl'), '')";

/**
 * Find stories, people, policies or programs. The only query for them, on the site and in the editor.
 *
 * @param {Object} options
 * @param {string} options.collection - 'story', 'person', 'policy' or 'program'
 * @param {boolean} [options.live] - What visitors see: approved fields, and nothing
 *   before its publish date or after its end date. Otherwise drafts
 * @param {string[][]} [options.terms] - Groups of ids. A record needs at least one
 *   term of each group; a term includes those below it
 * @param {string} [options.below] - Only what is below this page, at any depth
 * @param {string[]} [options.ids] - Only these, in this order unless `sort` is given
 * @param {string} [options.except] - Leaves out this one
 * @param {number} [options.classYear] - Only people of this class
 * @param {string} [options.search] - Part of the title
 * @param {'published'|'modified'|'unpublished'} [options.status]
 * @param {'here'|'news'|'other'} [options.source] - Where the full story is: on this site,
 *   the news site or another one. Only for drafts
 * @param {string} [options.newsSite] - The address of the news site, for `source`
 * @param {'newest'|'name'|'edited'} [options.sort='newest']
 * @param {number} [options.limit=20]
 * @param {number} [options.offset=0]
 * @returns {{ items: import('./entries.js').Entry[], total: number }}
 */
export function queryRecords({
  collection,
  live = false,
  terms = [],
  below,
  ids,
  except,
  classYear,
  search,
  status,
  source,
  newsSite,
  sort,
  limit = 20,
  offset = 0,
}) {
  const isLive = live ? 1 : 0;
  const where = ['r.collection = ?', 'r.live = ?', 'e.deleted_at IS NULL'];
  /** @type {any[]} */
  const params = [collection, isLive];
  const add = (sql, ...values) => {
    where.push(sql);
    params.push(...values);
  };

  if (live) {
    add("r.publish_date <= ? AND (r.end_date = '' OR r.end_date >= ?)", today(), today());
  }
  for (const group of terms) {
    add(
      `e.id IN (SELECT entry_id FROM entry_terms
         WHERE live = ? AND term_id IN (SELECT value FROM json_each(?)))`,
      isLive,
      JSON.stringify(termsFrom(group)),
    );
  }
  if (below) {
    const column = live ? 'live_path' : 'path';
    const path = get(`SELECT ${column} AS path FROM entries WHERE id = ? AND deleted_at IS NULL`, [
      below,
    ])?.path;
    // From "/law/" up to, but not including, "/law0": the sign after the slash.
    if (path) add(`e.${column} >= ? AND e.${column} < ?`, `${path}/`, `${path}0`);
    else add('0');
  }
  if (ids) add('e.id IN (SELECT value FROM json_each(?))', JSON.stringify(ids));
  if (except) add('e.id != ?', except);
  if (classYear) add('r.class_year = ?', classYear);
  if (search?.trim()) add('instr(lower(r.title), lower(?))', search.trim());
  if (Object.hasOwn(STATUS, status || '')) add(STATUS[status]);
  const news = newsSite ? `${new URL(newsSite).origin}/` : null;
  if (source === 'here') add(`${FULL_STORY} = ''`);
  if (source === 'news') add(`instr(${FULL_STORY}, ?) = 1`, news);
  if (source === 'other') add(`${FULL_STORY} <> '' AND instr(${FULL_STORY}, ?) IS NOT 1`, news);

  const from = `FROM record_index r JOIN entries e ON e.id = r.entry_id WHERE ${where.join(' AND ')}`;
  const { total } = get(`SELECT count(*) AS total ${from}`, params);

  let order = ORDER[sort] || ORDER.newest;
  if (ids && !sort) {
    order = '(SELECT key FROM json_each(?) WHERE value = e.id)';
    params.push(JSON.stringify(ids));
  }
  const rows = all(`SELECT e.id ${from} ORDER BY ${order} LIMIT ? OFFSET ?`, [
    ...params,
    limit,
    offset,
  ]);
  const items = rows.map(({ id }) => getEntry(id));
  return { items: live ? items.map(asLive) : items, total };
}

/** How many records are right below each page: { [pageId]: count }. */
export function countRecords() {
  return Object.fromEntries(
    all(
      `SELECT parent_id, count(*) AS n FROM entries
       WHERE collection IS NOT NULL AND deleted_at IS NULL GROUP BY parent_id`,
    ).map(({ parent_id: id, n }) => [id, n]),
  );
}

/** An entry without the fields that only editors may see (`"private": true`). */
export function withoutPrivate(entry) {
  const { schema } = getTypeById(entry.content_type_id);
  const fields = Object.fromEntries(
    Object.entries(entry.fields).filter(([name]) => !schema.fields[name]?.private),
  );
  return { ...entry, fields };
}

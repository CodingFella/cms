// server/src/import/records.js
// Saves stories, people, policies and programs from another system. Knows nothing about that system:
// its reader turns each item into a neutral record first.

import crypto from 'crypto';
import path from 'path';
import { all, get, run, transaction } from '../db/index.js';
import {
  approveEntry,
  createEntry,
  deleteEntry,
  getDraftByPath,
  getEntry,
  updateEntry,
} from '../models/entries.js';
import { LiveUrlError } from '../models/pages.js';
import { createTerm } from '../models/terms.js';
import { getType } from '../types/registry.js';
import { ValidationError } from '../validation.js';

/**
 * @typedef {Object} ImportRecord
 * @property {string} source - Its id in the other system, such as "t4:123"
 * @property {'story'|'person'|'policy'|'program'} collection
 * @property {string} path - Its URL here. The page above it is made if need be
 * @property {string} [sectionTitle] - For that page
 * @property {Object} fields - Without `parent`, `body` and terms
 * @property {Record<string, string[]>} [terms] - Names of terms by field; those
 *   that don't exist are made
 * @property {[string, Object][]} [blocks] - The text, as [type, fields]
 * @property {[string, Object][]} [sidebar] - The same for the column beside it
 */

/**
 * @typedef {Object} Outcome
 * @property {'created'|'updated'|'merged'|'unchanged'|'edited'|'deleted'|'taken'|'invalid'} action
 * @property {string} [entryId]
 * @property {string} [note]
 */

const hashOf = (record) =>
  crypto.createHash('sha256').update(JSON.stringify(record)).digest('hex');

export const importOf = (source) => get('SELECT * FROM imports WHERE source = ?', [source]);

export const rememberImport = (source, targetId, hash = '', savedAt = new Date().toISOString()) =>
  run('INSERT OR REPLACE INTO imports (source, target_id, hash, saved_at) VALUES (?, ?, ?, ?)', [
    source,
    targetId,
    hash,
    savedAt,
  ]);

/** When an entry or one of its blocks was last saved. */
const lastSaved = (id) =>
  get(
    `SELECT max(updated_at) AS at FROM entries
     WHERE id = ? OR (parent_id = ? AND entry_type IN ('block', 'container'))`,
    [id, id],
  ).at;

/** Changes an entry without making it look edited by hand, which would end its updates. */
export function keepImported(id, change) {
  const { entry_type: type, parent_id: parentId } = getEntry(id);
  const owner = type === 'page' ? id : parentId;
  const { at } = get('SELECT max(saved_at) AS at FROM imports WHERE target_id = ?', [owner]);
  const isUnedited = at && lastSaved(owner) <= at;
  change();
  if (isUnedited) run('UPDATE imports SET saved_at = ? WHERE target_id = ?', [lastSaved(owner), owner]);
}

/** Someone who was imported from another place already, by phonebook ID. */
function samePerson({ collection, fields }) {
  if (collection !== 'person' || !fields.phonebookId) return null;
  return get(
    `SELECT id FROM entries WHERE collection = 'person' AND deleted_at IS NULL
       AND json_extract(fields, '$.phonebookId') = ?`,
    [fields.phonebookId],
  )?.id;
}

/**
 * What importing a record would do, before any of its photos are fetched.
 * @param {ImportRecord} record
 * @param {{ replace?: boolean }} [options] - `replace` also overwrites what was
 *   edited or deleted here, and pages at the same URL
 * @returns {Outcome}
 */
export function planRecord(record, { replace = false } = {}) {
  const known = importOf(record.source);
  let entryId = known?.target_id;
  if (known && !getEntry(entryId)) {
    if (!replace) return { action: 'deleted' };
    entryId = null;
  }
  if (known && entryId && !replace && known.hash === hashOf(record)) {
    return { action: 'unchanged', entryId };
  }
  const merges = !entryId && samePerson(record);
  if (merges) entryId = merges;
  if (entryId) {
    // By the newest import, because several people can be merged into one.
    const { at } = get('SELECT max(saved_at) AS at FROM imports WHERE target_id = ?', [entryId]);
    if (!replace && (!at || lastSaved(entryId) > at)) return { action: 'edited', entryId };
    return { action: merges ? 'merged' : 'updated', entryId };
  }

  const there = getDraftByPath(record.path);
  if (there) {
    if (!replace) return { action: 'taken', note: `there is a page at ${record.path}` };
    const below = get('SELECT 1 FROM entries WHERE parent_id = ? AND entry_type = ? AND deleted_at IS NULL', [
      there.id,
      'page',
    ]);
    if (below) return { action: 'taken', note: `the page at ${record.path} has pages below it` };
  }
  return { action: 'created' };
}

const fitHeadline = (text) => (text.length > 80 ? `${text.slice(0, 77)}...` : text);

/** The page at a path. Makes it, and those above it, if there is none. */
function sectionAt(at, title, collection) {
  const page = getDraftByPath(at);
  if (page) return page.id;
  const above = path.dirname(at);
  const slug = path.basename(at);
  const words = slug.replace(/-+/g, ' ');
  const name = title || words[0].toUpperCase() + words.slice(1);
  const section = createEntry({
    contentType: 'page',
    slug,
    fields: {
      title: name,
      ...(above !== '/' && { parent: sectionAt(above) }),
      ...(collection && { hideFromMenu: true }), // nobody put it in the menu
    },
  });
  // A page shows its title only through a block.
  const blocks = [['hero', { headline: { level: 'h1', text: fitHeadline(name) } }]];
  if (collection) {
    const type = collection === 'story' ? 'story-list' : 'people-list';
    blocks.push([type, { section: section.id, style: 'beside', columns: '1', count: 20, paging: true }]);
  }
  const body = blocks.map(([contentType, fields]) => {
    const { id } = createEntry({ contentType, fields, parentId: section.id });
    return { row: [{ blockId: id, span: 12 }] };
  });
  updateEntry(section.id, { fields: { ...section.fields, body } });
  approveEntry(section.id);
  return section.id;
}

/** The ids of terms by name, wherever in the taxonomy they are. */
export const termIds = (taxonomy, names) =>
  names.map((name) => {
    const tidy = name.replace(/\s+/g, ' ').trim();
    const known = get(
      'SELECT id FROM terms WHERE taxonomy = ? AND name = ? COLLATE NOCASE ORDER BY created_at LIMIT 1',
      [taxonomy, tidy],
    );
    return (known || createTerm(taxonomy, { name: tidy })).id;
  });

const union = (a = [], b = []) => {
  const seen = new Set();
  return [...a, ...b].filter((item) => {
    const key = JSON.stringify(item);
    return !seen.has(key) && seen.add(key);
  });
};

/**
 * The fields of someone who also has a profile elsewhere: theirs stay, with the
 * other department and job as well.
 */
function mergePerson(fields, record, terms) {
  const merged = { ...fields };
  for (const [name, value] of Object.entries(record.fields)) {
    if (!merged[name]?.length) merged[name] = value;
  }
  for (const [name, ids] of Object.entries(terms)) merged[name] = union(fields[name], ids);
  const { jobTitle } = record.fields;
  const department = record.terms?.departments?.[0];
  if (jobTitle && (jobTitle !== fields.jobTitle || !fields.departments?.includes(terms.departments?.[0]))) {
    merged.positions = union(fields.positions, [{ title: jobTitle, department: department || '' }]);
  }
  return merged;
}

/**
 * Create or update a story, person or other record, and publish it.
 * @param {ImportRecord} record
 * @param {{ replace?: boolean }} [options] - See planRecord
 * @param {ImportRecord} [original] - The record as it was read, to recognize it by
 *   next time, if photos were added to it since
 * @returns {Outcome}
 */
export function saveRecord(record, options = {}, original = record) {
  const plan = planRecord(original, options);
  if (!['created', 'updated', 'merged'].includes(plan.action)) return plan;
  try {
    return transaction(() => write(record, plan, hashOf(original)))();
  } catch (err) {
    if (err instanceof ValidationError) {
      const errors = Object.entries(err.fieldErrors || {}).map(([field, message]) => `${field}: ${message}`);
      return { action: 'invalid', note: errors.join('; ') || err.message };
    }
    if (err instanceof LiveUrlError) return { action: 'invalid', note: err.message };
    throw err;
  }
}

function write(record, plan, hash) {
  const { collection, blocks = [], sidebar } = record;
  const { schema } = getType(collection);
  const terms = Object.fromEntries(
    Object.entries(record.terms || {}).map(([field, names]) => [
      field,
      termIds(schema.fields[field].taxonomy, names),
    ]),
  );

  let entry = plan.entryId && getEntry(plan.entryId);
  let fields;
  if (plan.action === 'merged') {
    fields = mergePerson(entry.fields, record, terms);
  } else {
    fields = { ...entry?.fields, ...record.fields, ...terms };
    if (entry && collection === 'person') {
      // They may have been merged with a profile that this import doesn't have.
      for (const [name, ids] of Object.entries(terms)) fields[name] = union(ids, entry.fields[name]);
      fields.positions = union(record.fields.positions, entry.fields.positions);
    }
  }

  if (!entry) {
    const there = getDraftByPath(record.path);
    if (there) deleteEntry(there.id);
    fields.parent = sectionAt(path.dirname(record.path), record.sectionTitle, collection);
    entry = createEntry({ contentType: collection, fields, slug: path.basename(record.path) });
  }
  if (plan.action !== 'merged') {
    const rowsOf = (list) =>
      list.map(([contentType, blockFields]) => {
        const block = createEntry({ contentType, fields: blockFields, parentId: entry.id });
        return { row: [{ blockId: block.id, span: 12 }] };
      });
    fields = {
      ...entry.fields,
      ...fields,
      body: rowsOf(blocks),
      ...(sidebar && { sidebar: rowsOf(sidebar) }),
    };
  }
  updateEntry(entry.id, { fields });
  approveEntry(entry.id);
  rememberImport(record.source, entry.id, hash, lastSaved(entry.id));
  return { ...plan, entryId: entry.id };
}

/** The names of all terms, to tell which ones an import has added. */
export const termNames = () =>
  new Set(all('SELECT taxonomy, name FROM terms').map(({ taxonomy, name }) => `${taxonomy}: ${name}`));

class Undo extends Error {}

/** Runs something that changes the database, and takes the changes back. */
export function dryRun(fn) {
  let result;
  try {
    transaction(() => {
      result = fn();
      throw new Undo();
    })();
  } catch (err) {
    if (!(err instanceof Undo)) throw err;
  }
  return result;
}

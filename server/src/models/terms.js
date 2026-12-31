// server/src/models/terms.js
// The terms of each taxonomy (taxonomies.js), and which entries have them.

import slugify from 'slugify';
import { all, generateId, get, run, transaction } from '../db/index.js';
import { getTaxonomy } from '../taxonomies.js';
import { getTypeById } from '../types/registry.js';
import { URL_VALUE, ValidationError } from '../validation.js';

const MAX_NAME = 100;
const MAX_CONTACT = 300;
const EMAIL = /^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i;

/**
 * @typedef {Object} Term
 * @property {string} id - e.g. "term_a1b2c3"; what a `terms` field stores
 * @property {string} taxonomy
 * @property {string} name
 * @property {string} slug
 * @property {string|null} parent_id
 * @property {string} description
 * @property {string|null} page_id - The page it links to
 * @property {string} url - Where it links to without a page here
 * @property {string} location
 * @property {string} email
 * @property {string} phone
 */

/** A term can't be removed or changed because of what depends on it. */
export class TermInUseError extends Error {
  name = 'TermInUseError';
}

/** @returns {Term|undefined} */
export const getTerm = (id) => get('SELECT * FROM terms WHERE id = ?', [id]);

/**
 * All terms of a taxonomy, by name.
 * @returns {(Term & { uses: number })[]} `uses`: the stories, people and other
 *   pages with this term, live or in their draft
 */
export function listTerms(taxonomy) {
  return all(
    `SELECT terms.*, (
       SELECT count(DISTINCT entry_id) FROM entry_terms
       JOIN entries ON entries.id = entry_id
       WHERE term_id = terms.id AND deleted_at IS NULL AND entry_type = 'page'
     ) AS uses
     FROM terms WHERE taxonomy = ? ORDER BY name COLLATE NOCASE, id`,
    [taxonomy],
  );
}

/** The ids of these terms and of all terms below them. */
export function termsFrom(ids) {
  return all(
    `WITH RECURSIVE tree(id) AS (
       SELECT value FROM json_each(?)
       UNION
       SELECT terms.id FROM terms JOIN tree ON terms.parent_id = tree.id)
     SELECT id FROM tree`,
    [JSON.stringify(ids)],
  ).map(({ id }) => id);
}

// ---------------------------------------------------------------------------
// Changing terms
// ---------------------------------------------------------------------------

/** A slug that no other term of the taxonomy has. */
function freeSlug(taxonomy, name, id = '') {
  const base = slugify(name, { lower: true, strict: true }) || 'term';
  const taken = (slug) =>
    get('SELECT 1 FROM terms WHERE taxonomy = ? AND slug = ? AND id != ?', [taxonomy, slug, id]);
  let slug = base;
  for (let n = 2; taken(slug); n++) slug = `${base}-${n}`;
  return slug;
}

function checkName(taxonomy, name, parentId, id = '') {
  const tidy = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : '';
  if (!tidy) throw new ValidationError({ name: 'Give it a name' });
  if (tidy.length > MAX_NAME) {
    throw new ValidationError({ name: `Must be at most ${MAX_NAME} characters` });
  }
  const same = get(
    `SELECT name FROM terms
     WHERE taxonomy = ? AND name = ? COLLATE NOCASE AND parent_id IS ? AND id != ?`,
    [taxonomy, tidy, parentId, id],
  );
  if (same) throw new ValidationError({ name: `"${same.name}" already exists here` });
  return tidy;
}

function checkParent(taxonomy, parentId, id) {
  if (!parentId) return null;
  if (!getTaxonomy(taxonomy).hierarchical) {
    throw new ValidationError({ parentId: "These terms can't be below each other" });
  }
  if (getTerm(parentId)?.taxonomy !== taxonomy) {
    throw new ValidationError({ parentId: 'This term no longer exists' });
  }
  if (id && termsFrom([id]).includes(parentId)) {
    throw new ValidationError({ parentId: "A term can't be below itself" });
  }
  return parentId;
}

/** The page a term links to, only for taxonomies whose links show somewhere. */
function checkPage(taxonomy, pageId) {
  if (!pageId) return null;
  if (!getTaxonomy(taxonomy).linked) {
    throw new ValidationError({ pageId: "These terms can't link to a page" });
  }
  const page = get(
    "SELECT id FROM entries WHERE id = ? AND entry_type = 'page' AND deleted_at IS NULL",
    [pageId],
  );
  if (!page) throw new ValidationError({ pageId: 'This page no longer exists' });
  return pageId;
}

/** How to reach a term, only for taxonomies that have that. */
function checkContact(taxonomy, input, before = {}) {
  const contact = {};
  for (const key of ['url', 'location', 'email', 'phone']) {
    const value = String(input[key] ?? before[key] ?? '').trim();
    if (value && !getTaxonomy(taxonomy).contact) {
      throw new ValidationError({ [key]: "These terms can't have contact details" });
    }
    if (value.length > MAX_CONTACT) {
      throw new ValidationError({ [key]: `Must be at most ${MAX_CONTACT} characters` });
    }
    contact[key] = value;
  }
  if (contact.url && !URL_VALUE.test(contact.url)) {
    throw new ValidationError({ url: 'The address must be a path, such as /about, or start with https://' });
  }
  if (contact.email && !EMAIL.test(contact.email)) {
    throw new ValidationError({ email: 'This is not an email address' });
  }
  return contact;
}

/**
 * @param {string} taxonomy
 * @param {{ name: string, parentId?: string, description?: string, pageId?: string,
 *   url?: string, location?: string, email?: string, phone?: string }} input
 * @returns {Term}
 * @throws {ValidationError}
 */
export const createTerm = transaction((taxonomy, { name, parentId, description, pageId, ...rest }) => {
  const { url, location, email, phone } = checkContact(taxonomy, rest);
  const parent = checkParent(taxonomy, parentId);
  const tidy = checkName(taxonomy, name, parent);
  const id = generateId('term');
  const now = new Date().toISOString();
  run(
    `INSERT INTO terms (id, taxonomy, name, slug, parent_id, description, page_id, url, location, email, phone, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      taxonomy,
      tidy,
      freeSlug(taxonomy, tidy),
      parent,
      String(description || '').trim(),
      checkPage(taxonomy, pageId),
      url,
      location,
      email,
      phone,
      now,
      now,
    ],
  );
  return getTerm(id);
});

/**
 * Change some of a term. Live at once, wherever it shows.
 * @param {string} id
 * @param {{ name?: string, parentId?: string|null, description?: string, pageId?: string|null,
 *   url?: string, location?: string, email?: string, phone?: string }} changes
 * @returns {Term}
 * @throws {ValidationError}
 */
export const updateTerm = transaction((id, changes) => {
  const term = getTerm(id);
  const parent =
    changes.parentId === undefined
      ? term.parent_id
      : checkParent(term.taxonomy, changes.parentId, id);
  const name = checkName(term.taxonomy, changes.name ?? term.name, parent, id);
  const { url, location, email, phone } = checkContact(term.taxonomy, changes, term);
  run(
    `UPDATE terms SET name = ?, slug = ?, parent_id = ?, description = ?, page_id = ?,
       url = ?, location = ?, email = ?, phone = ?, updated_at = ?
     WHERE id = ?`,
    [
      name,
      name === term.name ? term.slug : freeSlug(term.taxonomy, name, id),
      parent,
      String(changes.description ?? term.description).trim(),
      changes.pageId === undefined ? term.page_id : checkPage(term.taxonomy, changes.pageId),
      url,
      location,
      email,
      phone,
      new Date().toISOString(),
      id,
    ],
  );
  return getTerm(id);
});

/** Puts one id in place of another in every list of ids, without repeating it. */
function replaceId(value, from, into) {
  if (Array.isArray(value)) {
    if (!value.includes(from)) return value.map((item) => replaceId(item, from, into));
    return [...new Set(value.map((item) => (item === from ? into : item)))];
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceId(item, from, into)]),
    );
  }
  return value;
}

/**
 * Move everything that has a term to another one, and remove it. Nothing becomes
 * "Modified": the drafts, the approved versions and the history all change alike.
 * @param {string} id
 * @param {string} intoId - A term of the same taxonomy
 * @returns {Term} The one that is left
 * @throws {ValidationError}
 */
export const mergeTerm = transaction((id, intoId) => {
  const term = getTerm(id);
  const into = getTerm(intoId);
  if (!into || into.taxonomy !== term.taxonomy || into.id === id) {
    throw new ValidationError({ into: 'Choose another term' });
  }
  // The other term may be below this one.
  if (termsFrom([id]).includes(intoId)) {
    run('UPDATE terms SET parent_id = ? WHERE id = ?', [term.parent_id, intoId]);
  }
  run('UPDATE terms SET parent_id = ? WHERE parent_id = ?', [intoId, id]);

  const changed = new Set();
  for (const [table, owner] of [['entries', 'id'], ['revisions', 'entry_id']]) {
    const rows = all(
      `SELECT id, ${owner} AS entry, fields FROM ${table} WHERE instr(fields, ?)`,
      [`"${id}"`],
    );
    for (const row of rows) {
      const fields = replaceId(JSON.parse(row.fields), id, intoId);
      run(`UPDATE ${table} SET fields = ? WHERE id = ?`, [JSON.stringify(fields), row.id]);
      changed.add(row.entry);
    }
  }
  changed.forEach(indexTerms);
  run('DELETE FROM entry_terms WHERE term_id = ?', [id]);
  run('DELETE FROM terms WHERE id = ?', [id]);
  return getTerm(intoId);
});

/**
 * How many entries would miss a term: pages, stories and people, and the blocks
 * that are on one. A block that was taken off its page is still in the database,
 * but nothing mentions it.
 */
function countUses(id) {
  return get(
    `SELECT count(*) AS n FROM entries used
     WHERE used.deleted_at IS NULL
       AND used.id IN (SELECT entry_id FROM entry_terms WHERE term_id = ?)
       AND (used.entry_type NOT IN ('block', 'container') OR EXISTS (
         SELECT 1 FROM entries owner
         LEFT JOIN revisions ON revisions.id = owner.approved_revision_id
         WHERE owner.deleted_at IS NULL
           AND (instr(owner.fields, '"' || used.id || '"') OR instr(revisions.fields, '"' || used.id || '"'))))`,
    [id],
  ).n;
}

/**
 * Delete a term that nothing has. For others there is mergeTerm.
 * @throws {TermInUseError}
 */
export const deleteTerm = transaction((id) => {
  if (get('SELECT 1 FROM terms WHERE parent_id = ?', [id])) {
    throw new TermInUseError('There are terms below this one. Move or merge them first.');
  }
  const uses = countUses(id);
  if (uses) {
    const places = uses === 1 ? '1 place uses' : `${uses} places use`;
    throw new TermInUseError(`${places} this term. Merge it into another one instead.`);
  }
  run('DELETE FROM entry_terms WHERE term_id = ?', [id]);
  run('DELETE FROM terms WHERE id = ?', [id]);
});

// ---------------------------------------------------------------------------
// The terms of entries
// ---------------------------------------------------------------------------

const termFields = (schema) =>
  Object.entries(schema.fields).filter(([, def]) => def.type === 'terms');

/** The fields without terms that don't exist, or not in the field's taxonomy. */
export function keepKnownTerms(schema, fields) {
  const out = { ...fields };
  for (const [name, { taxonomy }] of termFields(schema)) {
    if (!Array.isArray(out[name])) continue;
    out[name] = [...new Set(out[name])].filter((id) => getTerm(id)?.taxonomy === taxonomy);
  }
  return out;
}

/** Work out anew which terms an entry has, in its draft and live. */
export function indexTerms(entryId) {
  const entry = get(
    `SELECT entries.content_type_id, entries.fields, revisions.fields AS live_fields FROM entries
     LEFT JOIN revisions ON revisions.id = approved_revision_id WHERE entries.id = ?`,
    [entryId],
  );
  const type = getTypeById(entry.content_type_id);
  const names = type ? termFields(type.schema).map(([name]) => name) : [];
  if (!names.length) return;

  run('DELETE FROM entry_terms WHERE entry_id = ?', [entryId]);
  for (const [live, json] of [[0, entry.fields], [1, entry.live_fields]]) {
    const fields = json ? JSON.parse(json) : {};
    // Joined with the terms, because an old revision can have one that is gone.
    run(
      `INSERT OR IGNORE INTO entry_terms (entry_id, term_id, live)
       SELECT ?, terms.id, ? FROM json_each(?) JOIN terms ON terms.id = value`,
      [entryId, live, JSON.stringify(names.flatMap((name) => fields[name] || []))],
    );
  }
}

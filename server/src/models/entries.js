// server/src/models/entries.js
// Data access layer for accessing database

import slugify from 'slugify';
import { get, all, run, generateId, transaction } from '../db/index.js';
import { getType, getTypeById, schemaOf } from '../types/registry.js';
import { findErrors } from './entryErrors.js';
import { computePath, LiveUrlError, publishUrl } from './pages.js';
import { newsCopyOf } from './newsCopies.js';
import { hasOwnPage, indexRecord, isElsewhere, isScheduled, scheduledFor } from './records.js';
import { keepKnownTerms } from './terms.js';
import { assertParent, pagesFrom } from './tree.js';
import { validateFields, ValidationError } from '../validation.js';
import { sanitizeFields } from '../sanitize.js';
import { today } from '../today.js';

// =============================================================================
// Type Definitions
// =============================================================================

/**
 * @typedef {Object} EntryFields
 * @property {string} [title]
 * @property {*} [key: string] - Dynamic fields defined by the content type schema
 */

/**
 * @typedef {Object} Entry
 * @property {string} id - Unique entry ID (e.g., "ent_a1b2c3d4e5f6")
 * @property {string} content_type_id - Stable content type ID (e.g., "ct_x7y8z9")
 * @property {string} entry_type - Entry kind: 'page' | 'link' | 'block' | 'layout' | 'container'
 * @property {string|null} slug - URL segment for pages/layouts; NULL for blocks/containers
 * @property {string} status - Lifecycle status: 'pending' | 'approved' | 'inactive'
 * @property {EntryFields} fields - Parsed field values as an object
 * @property {string|null} path - Materialized URL path (pages only)
 * @property {string|null} parent_id - Parent page in tree (pages, links) or owning page (blocks)
 * @property {number} position - Pages and links: the place among those with the
 *   same parent. It has no draft (models/tree.js)
 * @property {string|null} [live_slug] - Published pages: the approved slug,
 *   while `slug`, `path` and `parent_id` may hold a change waiting for approval
 * @property {string|null} [live_path]
 * @property {string|null} [live_parent_id]
 * @property {string|null} collection - Stories and people: the name of their
 *   content type. They are pages that aren't in the page tree (models/records.js)
 * @property {string|null} layout_id - Layout entry ID (pages only)
 * @property {Object|null} overrides - Per-page field overrides on inherited layout blocks
 * @property {string} created_at - ISO timestamp
 * @property {string} updated_at - ISO timestamp
 * @property {string|null} approved_at - ISO timestamp of last approval
 * @property {string|null} deleted_at - ISO timestamp if soft-deleted
 * @property {boolean} [unpublished_changes] - Pages, links and layouts only: approving
 *   would change what is live, whether the edit was to the entry or its blocks
 * @property {string} [scheduled_for] - Stories only: the published version has this
 *   publish date, which is still to come
 * @property {Object.<string, number>} [error_counts] - The same: how many errors stand in
 *   the way of publishing that, by place (models/entryErrors.js)
 * @property {boolean} [unpublished_sidebar] - Pages only: some of that is in the
 *   sidebar
 */

/**
 * @typedef {Object} EntryRow
 * @property {string} id
 * @property {string} content_type_id
 * @property {string} entry_type
 * @property {string|null} slug - NULL for blocks/containers
 * @property {string} status
 * @property {string} fields - JSON string (not yet parsed)
 * @property {string|null} path
 * @property {string|null} parent_id
 * @property {string|null} layout_id
 * @property {string|null} overrides - JSON string or null
 * @property {string} created_at
 * @property {string} updated_at
 * @property {string|null} approved_at
 * @property {string|null} deleted_at
 */

/**
 * @typedef {Object} CreateEntryInput
 * @property {string} contentType - Content type name (e.g., "hero")
 * @property {EntryFields} fields - Field values to store
 * @property {string} [slug] - Optional slug override for pages/layouts only;
 *   auto-generated from schema.slug.source if omitted. Ignored for blocks/containers.
 */

/**
 * @typedef {Object} UpdateEntryInput
 * @property {EntryFields} [fields] - Updated field values
 * @property {string} [slug] - Updated slug (pages/layouts only; ignored for blocks/containers)
 * @property {boolean} [validate=true] - False for editor drafts, which may have errors
 *   until they are published. Data of the wrong kind is refused either way.
 */

/**
 * @typedef {Object} ListEntriesOptions
 * @property {string} [status] - Filter by status: 'pending' | 'approved' | 'inactive'
 * @property {boolean} [published] - Only entries with an approved revision to
 *   render. Use this, not `status`, for public-facing lists (ADR 001).
 *   Entries come back with their approved fields, not the draft.
 * @property {number} [limit=50] - Max entries to return
 * @property {number} [offset=0] - Number of entries to skip
 */

// =============================================================================
// Internal Helpers
// =============================================================================

/** Pages and layouts have a slug: their name in URLs. */
const hasSlug = (entryType) => entryType === 'page' || entryType === 'layout';

/** Pages, and links to other places, make up the page tree. */
export const isInTree = (entryType) => entryType === 'page' || entryType === 'link';

/** Pages, links and layouts are published as a whole; blocks only as part of one. */
export function isPublishable({ entry_type: entryType }) {
  return isInTree(entryType) || entryType === 'layout';
}

/** The place after the last page or link below a page, or on the top level. */
const lastPosition = (parentId) =>
  get(
    `SELECT coalesce(max(position), 0) + 1 AS position FROM entries
     WHERE entry_type IN ('page', 'link') AND collection IS NULL
       AND parent_id IS ? AND deleted_at IS NULL`,
    [parentId],
  ).position;

// The unapproved blocks of a page or layout. Child pages also point at their
// parent with parent_id, but are published on their own.
const PENDING_BLOCKS = `SELECT id FROM entries
  WHERE parent_id = ? AND entry_type IN ('block', 'container')
    AND status = 'pending' AND deleted_at IS NULL`;

/** Whether a page's sidebar, or the kind it is, differs from what is live. */
function sidebarChanged({ approved_revision_id: revisionId, fields }) {
  const partOf = ({ sidebarType, sidebar }) => JSON.stringify([sidebarType || '', sidebar || []]);
  const approved =
    revisionId && get('SELECT fields FROM revisions WHERE id = ?', [revisionId]);
  if (partOf(fields) !== partOf(approved ? JSON.parse(approved.fields) : {})) return true;
  return (fields.sidebar || []).some(({ row }) =>
    row.some(
      ({ blockId }) =>
        get('SELECT status FROM entries WHERE id = ?', [blockId])?.status === 'pending',
    ),
  );
}

/**
 * Parse JSON columns from a raw database row into JavaScript objects.
 * @param {EntryRow} row - Raw row from better-sqlite3
 * @returns {Entry} Entry with parsed fields and overrides
 */
function parseEntry(row) {
  const entry = {
    ...row,
    fields: JSON.parse(row.fields),
    overrides: row.overrides ? JSON.parse(row.overrides) : null,
  };
  if (isPublishable(row)) {
    entry.unpublished_changes =
      row.status !== 'approved' || !!get(`${PENDING_BLOCKS} LIMIT 1`, [row.id]);
    entry.error_counts = entry.unpublished_changes ? findErrors(entry).counts : {};
  }
  if (row.entry_type === 'page') {
    entry.unpublished_sidebar = entry.unpublished_changes && sidebarChanged(entry);
  }
  const day = row.collection && scheduledFor(row.id);
  if (day) entry.scheduled_for = day;
  if (newsCopyOf(entry)) entry.from_news = true;
  else if (isElsewhere(entry)) entry.is_elsewhere = true;
  return entry;
}

// =============================================================================
// Public API
// =============================================================================

/** The settings a new entry starts with. */
const defaultFields = (schema) =>
  Object.fromEntries(
    Object.entries(schema.fields)
      .filter(([, field]) => field.default !== undefined)
      .map(([name, { type, default: value }]) => [
        name,
        type === 'date' && value === 'today' ? today() : value,
      ]),
  );

/**
 * Create a new entry and its first revision.
 * @param {CreateEntryInput} input
 * @returns {Entry} The created entry with parsed fields
 * @throws {Error} If the content type is unknown or the slug source field is missing
 */
export const createEntry = transaction(
  ({ contentType, fields, slug: explicitSlug, validate = true, parentId: explicitParentId }) => {
    const type = getType(contentType);
    if (!type) throw new Error(`Unknown content type: ${contentType}`);

    fields = sanitizeFields(type.schema, { ...defaultFields(type.schema), ...fields });
    fields = keepKnownTerms(type.schema, fields);

    if (validate) {
      const { valid, errors } = validateFields(type.schema, fields, schemaOf);
      if (!valid) throw new ValidationError(errors);
    }

    const entryType = type.schema.entryType || 'block';

    // pages and layouts need a unique human readable identifier

    const isPage = entryType === 'page';
    let slug = null;

    if (hasSlug(entryType)) {
      const sourceField = type.schema.slug?.source;
      const sourceValue = fields[sourceField];
      slug = explicitSlug
        ? slugify(explicitSlug, { lower: true, strict: true })
        : slugify(sourceValue, { lower: true, strict: true });
      // Without one, a page would get the URL of the page above it.
      if (!slug) throw new ValidationError({ [sourceField]: 'Use at least one letter or number' });
    }

    let parentId = explicitParentId;
    let computedPath = null;
    let layoutId = null;
    let position = 0;
    const collection = type.schema.collection ? contentType : null;
    if (isInTree(entryType)) {
      parentId = fields.parent || null;
      assertParent(parentId, collection);
      if (!collection) position = lastPosition(parentId);
    }
    if (isPage) {
      layoutId = fields.layout || null;
      computedPath = computePath({ slug, parent_id: parentId });
    }

    const id = generateId('ent');
    const now = new Date().toISOString();
    const fieldsJson = JSON.stringify(fields);

    run(
      `INSERT INTO entries (id, content_type_id, entry_type, slug, path, parent_id, position, collection, layout_id, status, fields, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        id,
        type.id,
        entryType,
        slug,
        computedPath,
        parentId,
        position,
        collection,
        layoutId,
        fieldsJson,
        now,
        now,
      ],
    );

    run(
      `INSERT INTO revisions (id, entry_id, fields, created_at)
     VALUES (?, ?, ?, ?)`,
      [generateId('rev'), id, fieldsJson, now],
    );
    indexRecord(id);

    return {
      id,
      content_type_id: type.id,
      entry_type: entryType,
      slug,
      status: 'pending',
      fields,
      path: computedPath,
      parent_id: parentId,
      position,
      collection,
      layout_id: layoutId,
      overrides: null,
      created_at: now,
      updated_at: now,
      approved_at: null,
      deleted_at: null,
    };
  },
);

/**
 * Get a single entry by its ID.
 * @param {string} id - Entry ID (e.g., "ent_a1b2c3d4e5f6")
 * @returns {Entry|null} The entry, or null if not found / soft-deleted
 */
export function getEntry(id) {
  const row = get('SELECT * FROM entries WHERE id = ? AND deleted_at IS NULL', [
    id,
  ]);

  if (!row) return null;

  return parseEntry(row);
}

/**
 * List entries for a content type, with optional status filter and pagination.
 * @param {string} contentType - Content type name (e.g., "product")
 * @param {ListEntriesOptions} [options={}]
 * @returns {Entry[]} Array of entries with parsed fields
 */
export function listEntries(
  contentType,
  { status, published, limit = 50, offset = 0 } = {},
) {
  const type = getType(contentType);
  if (!type) return [];

  let sql =
    'SELECT * FROM entries WHERE content_type_id = ? AND deleted_at IS NULL';
  /** @type {any[]} */
  const params = [type.id];

  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }

  // Live entries — those with something approved to render. Prefer this over
  // `status: 'approved'` for anything public-facing: an edit resets status to
  // 'pending' without taking the approved revision offline (ADR 001).
  if (published) {
    sql += ' AND approved_revision_id IS NOT NULL';
  }

  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const entries = all(sql, params).map(parseEntry);
  return published ? entries.map(asLive) : entries;
}

/**
 * Find entries of a type to choose from, by part of their title.
 * @param {string} contentType
 * @param {{ search?: string, ids?: string[], limit?: number }} options - `ids`:
 *   these instead, for showing what was chosen
 * @returns {{ id: string, label: string, path: string|null }[]}
 */
export function listOptions(contentType, { search = '', ids, limit = 20 } = {}) {
  const [condition, value, order] = ids
    ? ['id IN (SELECT value FROM json_each(?))', JSON.stringify(ids), 'label']
    : ['instr(lower(label), lower(?))', search.trim(), 'length(label), label'];
  return all(
    `SELECT id, label, path FROM (
       SELECT id, path,
         coalesce(json_extract(fields, '$.title'), json_extract(fields, '$.name'), slug) AS label
       FROM entries WHERE content_type_id = ? AND deleted_at IS NULL)
     WHERE ${condition} ORDER BY ${order} COLLATE NOCASE LIMIT ?`,
    [getType(contentType).id, value, ids ? ids.length : limit],
  );
}

/**
 * Update an entry. Fields are REPLACED, not merged — pass the complete field
 * set, including unchanged values. Sets status back to 'pending' (ADR 001)
 * and creates a new revision.
 * @param {string} id - Entry ID to update
 * @param {UpdateEntryInput} updates - Fields (required) and optional slug.
 *   Without a slug, a page's slug follows its title only until the page is
 *   published, and only if it wasn't set by hand.
 * @returns {Entry|null} The updated entry
 * @throws {Error} If the entry does not exist or fields is missing
 */
export const updateEntry = transaction((id, { fields, slug, validate = true }) => {
  const existing = getEntry(id);
  if (!existing) throw new Error(`Entry not found: ${id}`);

  const type = getTypeById(existing.content_type_id);
  if (!type)
    throw new Error(`Unknown content type ID: ${existing.content_type_id}`);

  if (!fields) throw new Error('updateEntry requires fields');

  fields = keepKnownTerms(type.schema, sanitizeFields(type.schema, fields));

  const { errors, malformed } = validateFields(type.schema, fields, schemaOf);
  const refused = validate ? errors : malformed;
  if (Object.keys(refused).length > 0) throw new ValidationError(refused);

  const now = new Date().toISOString();
  const fieldsJson = JSON.stringify(fields);

  let updatedSlug = existing.slug;

  if (hasSlug(existing.entry_type)) {
    const toSlug = (text) => slugify(text || '', { lower: true, strict: true });
    const source = type.schema.slug?.source;
    if (slug) {
      updatedSlug = toSlug(slug);
      if (!updatedSlug) {
        throw new ValidationError({ slug: 'Use at least one letter or number' });
      }
    } else if (
      existing.entry_type === 'layout' ||
      (!existing.approved_revision_id && existing.slug === toSlug(existing.fields[source]))
    ) {
      updatedSlug = toSlug(fields[source]) || existing.slug;
    }
  }

  // Update parent_id if this is a page or link and parent changed
  let { parent_id: parentId, position } = existing;
  if (isInTree(existing.entry_type) && fields?.parent !== undefined) {
    parentId = fields.parent || null;
    if (parentId !== existing.parent_id) {
      assertParent(parentId, existing.collection);
      if (!existing.collection) position = lastPosition(parentId);
    }
  }

  // Keep the column deleteEntry checks in step with the page's layout
  const layoutId =
    existing.entry_type === 'page' ? fields.layout || null : existing.layout_id;

  run(
    `UPDATE entries SET fields = ?, slug = ?, parent_id = ?, position = ?, layout_id = ?, status = 'pending', updated_at = ? WHERE id = ?`,
    [fieldsJson, updatedSlug, parentId, position, layoutId, now, id],
  );

  // Now recompute this entry's path and cascade to descendants
  if (existing.entry_type === 'page') {
    const updated = getEntry(id);
    const newPath = computePath(updated);
    if (newPath !== existing.path) {
      run('UPDATE entries SET path = ? WHERE id = ?', [newPath, id]);
      recomputeDescendantPaths(id);
    }
  }

  run(
    `INSERT INTO revisions (id, entry_id, fields, created_at)
     VALUES (?, ?, ?, ?)`,
    [generateId('rev'), id, fieldsJson, now],
  );
  indexRecord(id);

  return getEntry(id);
});

/**
 * Soft-delete an entry. A page goes with all pages below it, and with their
 * blocks and links.
 * @param {string} id - Entry ID to delete
 * @returns {boolean} True if the entry was found and deleted
 * @throws {LiveUrlError} If a page that is moving away is still live below it
 */
export const deleteEntry = transaction((id) => {
  const existing = getEntry(id);
  if (!existing) return false;

  // Layouts: block deletion while pages still reference them
  if (existing.entry_type === 'layout') {
    const referencing = all(
      `SELECT id, slug FROM entries
       WHERE layout_id = ? AND deleted_at IS NULL`,
      [id],
    );
    if (referencing.length > 0) {
      const slugs = referencing.map((p) => p.slug).join(', ');
      throw new Error(
        `Cannot delete layout: still used by ${referencing.length} page(s): ${slugs}`,
      );
    }
  }

  // As JSON, because a list of ids can be longer than SQLite allows parameters
  const ids = JSON.stringify(existing.entry_type === 'page' ? pagesFrom(id) : []);
  const staying = get(
    `SELECT id FROM entries
     WHERE entry_type = 'page' AND deleted_at IS NULL AND approved_revision_id IS NOT NULL
       AND live_parent_id IN (SELECT value FROM json_each(?))
       AND id NOT IN (SELECT value FROM json_each(?))`,
    [ids, ids],
  );
  if (staying) {
    const { fields, live_path: livePath } = getEntry(staying.id);
    throw new LiveUrlError(
      `"${fields.title}" is moving away, but is still live at ${livePath}. Publish that page first.`,
    );
  }

  const now = new Date().toISOString();

  const result = run(
    'UPDATE entries SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, id],
  );
  if (result.changes === 0) return false;

  if (existing.entry_type === 'page') {
    run(
      `UPDATE entries SET deleted_at = ?
       WHERE deleted_at IS NULL
         AND (id IN (SELECT value FROM json_each(?))
           OR (entry_type IN ('block', 'container', 'link')
             AND parent_id IN (SELECT value FROM json_each(?))))`,
      [now, ids, ids],
    );
  }

  return true;
});

/**
 * Approve an entry (set status to 'approved'). A page or layout is published
 * whole: this approves its pending blocks too, and a page's URL.
 * @param {string} entryOrId - Entry or ID to approve
 * @returns {Entry|null} The updated entry, or null if not found
 * @throws {LiveUrlError} If the page's URL is still taken on the live site
 */
export const approveEntry = transaction((entryOrId) => {
  const id = typeof entryOrId === 'string' ? entryOrId : entryOrId.id;
  const now = new Date().toISOString();

  // Find the latest revision for this entry — this becomes the live version
  const latestRevision = get(
    `SELECT id FROM revisions WHERE entry_id = ? ORDER BY created_at DESC LIMIT 1`,
    [id],
  );
  if (!latestRevision) return null; // no revision = nothing to approve

  const result = run(
    `UPDATE entries
     SET status = 'approved',
         approved_revision_id = ?,
         approved_at = ?,
         updated_at = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [latestRevision.id, now, now, id],
  );
  if (result.changes === 0) return null;
  indexRecord(id);

  const entry = getEntry(id);
  if (entry.entry_type === 'page') publishUrl(id);
  if (isPublishable(entry)) {
    for (const block of all(PENDING_BLOCKS, [id])) {
      approveEntry(block.id); // recurse — nested transactions are safe in better-sqlite3
    }
  }

  return getEntry(id);
});

/**
 * Recomputes the paths of all pages below one whose own path has changed.
 * One statement, because a section can have thousands.
 * @param {string} pageId
 */
export function recomputeDescendantPaths(pageId) {
  // The + keeps SQLite from going through all pages for each one, by their type.
  run(
    `WITH RECURSIVE below(id, path) AS (
       SELECT id, path FROM entries WHERE id = ?
       UNION ALL
       SELECT entries.id, below.path || '/' || entries.slug
       FROM below JOIN entries ON entries.parent_id = below.id
       WHERE +entries.entry_type = 'page' AND entries.deleted_at IS NULL)
     UPDATE entries SET path = below.path FROM below
     WHERE entries.id = below.id AND below.id != ?`,
    [pageId, pageId],
  );
}

/**
 * Returns the live page at `path` — one that has an approved revision to
 * render. Gates on `approved_revision_id`, NOT on `status` (ADR 001): saving an
 * edit sets status back to 'pending', so a status gate would take an already
 * published page offline the moment someone edits it. That's the "Modified"
 * state — live from its approved revision, with newer edits pending.
 *
 * The returned `fields` and URL are the approved ones, never the draft. A story
 * isn't there before its publish date.
 *
 * @param {string} path
 * @return {Entry}
 */
export function getEntryByPath(path) {
  const row = get(
    "SELECT * FROM entries WHERE live_path = ? AND entry_type = 'page' AND approved_revision_id IS NOT NULL AND deleted_at IS NULL",
    [path],
  );
  const entry = row && asLive(getEntry(row.id));
  return entry && !isScheduled(entry) && hasOwnPage(entry) ? entry : null;
}

/**
 * Returns the page at `path` as the preview shows it: any page, with its draft.
 * A page that is waiting to move is found at its old URL too, because links to
 * it may not have been updated yet.
 *
 * @param {string} path
 * @return {Entry|null}
 */
export function getDraftByPath(path) {
  for (const column of ['path', 'live_path']) {
    const row = get(
      `SELECT id FROM entries WHERE ${column} = ? AND entry_type = 'page' AND deleted_at IS NULL`,
      [path],
    );
    if (row) return getEntry(row.id);
  }
  return null;
}

/**
 * Get the fields that are LIVE for an entry — the snapshot from its approved
 * revision, not the current draft fields. Returns null if never approved. (ADR 001)
 * @param {Entry} entry - A parsed entry (must have approved_revision_id)
 * @returns {object|null} Parsed approved fields, or null if no approved revision
 */
export function getApprovedFields(entry) {
  if (!entry.approved_revision_id) return null;

  const revision = get(`SELECT fields FROM revisions WHERE id = ?`, [
    entry.approved_revision_id,
  ]);
  if (!revision) return null;

  return JSON.parse(revision.fields);
}

/** An entry as visitors see it: approved fields and URL in place of the draft. */
export function asLive(entry) {
  const live = { ...entry, fields: getApprovedFields(entry) };
  if (entry.entry_type === 'page') {
    live.slug = entry.live_slug;
    live.path = entry.live_path;
    live.parent_id = entry.live_parent_id;
  }
  return live;
}

// server/src/models/entries.js
// Data access layer for accessing database

import slugify from 'slugify';
import { get, all, run, generateId, transaction } from '../db/index.js';
import { getType, getTypeById } from '../types/registry.js';
import { computePath } from './pages.js';
import { validateFields, ValidationError } from '../validation.js';
import { sanitizeFields } from '../sanitize.js';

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
 * @property {string} entry_type - Entry kind: 'page' | 'block' | 'layout' | 'container'
 * @property {string|null} slug - URL segment for pages/layouts; NULL for blocks/containers
 * @property {string} status - Lifecycle status: 'pending' | 'approved' | 'inactive'
 * @property {EntryFields} fields - Parsed field values as an object
 * @property {string|null} path - Materialized URL path (pages only)
 * @property {string|null} parent_id - Parent page in tree (pages) or owning page (blocks)
 * @property {string|null} layout_id - Layout entry ID (pages only)
 * @property {Object|null} overrides - Per-page field overrides on inherited layout blocks
 * @property {string} created_at - ISO timestamp
 * @property {string} updated_at - ISO timestamp
 * @property {string|null} approved_at - ISO timestamp of last approval
 * @property {string|null} deleted_at - ISO timestamp if soft-deleted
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

/**
 * Parse JSON columns from a raw database row into JavaScript objects.
 * @param {EntryRow} row - Raw row from better-sqlite3
 * @returns {Entry} Entry with parsed fields and overrides
 */
function parseEntry(row) {
  const latest = get(
    'SELECT id FROM revisions WHERE entry_id = ? ORDER BY created_at DESC LIMIT 1',
    [row.id],
  );

  return {
    ...row,
    fields: JSON.parse(row.fields),
    overrides: row.overrides ? JSON.parse(row.overrides) : null,
    latest_revision_id: latest?.id || null,
  };
}

// =============================================================================
// Public API
// =============================================================================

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

    fields = sanitizeFields(type.schema, fields);

    if (validate) {
      const { valid, errors } = validateFields(type.schema, fields);
      if (!valid) throw new ValidationError(errors);
    }

    const entryType = type.schema.entryType || 'block';

    // pages and layouts need a unique human readable identifier
    const needsSlug = entryType === 'page' || entryType === 'layout';

    const isPage = entryType === 'page';
    let slug = null;

    if (needsSlug) {
      const sourceField = type.schema.slug?.source;
      const sourceValue = fields[sourceField];
      slug = explicitSlug
        ? slugify(explicitSlug, { lower: true, strict: true })
        : slugify(sourceValue, { lower: true, strict: true });
    }

    let parentId = explicitParentId;
    let computedPath = null;
    let layoutId = null;
    if (isPage) {
      parentId = fields.parent || null;
      layoutId = fields.layout || null;
      computedPath = computePath({ slug, parent_id: parentId });
    }

    const id = generateId('ent');
    const now = new Date().toISOString();
    const fieldsJson = JSON.stringify(fields);

    run(
      `INSERT INTO entries (id, content_type_id, entry_type, slug, path, parent_id, layout_id, status, fields, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      [
        id,
        type.id,
        entryType,
        slug,
        computedPath,
        parentId,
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

    return {
      id,
      content_type_id: type.id,
      entry_type: entryType,
      slug,
      status: 'pending',
      fields,
      path: computedPath,
      parent_id: parentId,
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
 * Update an entry. Fields are REPLACED, not merged — pass the complete field
 * set, including unchanged values. Sets status back to 'pending' (ADR 001)
 * and creates a new revision.
 * @param {string} id - Entry ID to update
 * @param {UpdateEntryInput} updates - Fields (required) and optional slug
 * @returns {Entry|null} The updated entry
 * @throws {Error} If the entry does not exist or fields is missing
 */
export const updateEntry = transaction((id, { fields, slug }) => {
  const existing = getEntry(id);
  if (!existing) throw new Error(`Entry not found: ${id}`);

  const type = getTypeById(existing.content_type_id);
  if (!type)
    throw new Error(`Unknown content type ID: ${existing.content_type_id}`);

  if (!fields) throw new Error('updateEntry requires fields');

  fields = sanitizeFields(type.schema, fields);

  const { valid, errors } = validateFields(type.schema, fields);
  if (!valid) throw new ValidationError(errors);

  const now = new Date().toISOString();
  const fieldsJson = JSON.stringify(fields);

  let updatedSlug = existing.slug;

  // TODO: blocks can't update their slug, but make sure pages can
  if (existing.entry_type !== 'block') {
    if (slug) {
      updatedSlug = slugify(slug, { lower: true, strict: true });
    } else {
      const sourceField = type?.schema.slug?.source;
      if (sourceField && fields[sourceField]) {
        updatedSlug = slugify(fields[sourceField], {
          lower: true,
          strict: true,
        });
      }
    }
  }

  // Update parent_id if this is a page and parent changed
  let parentId = existing.parent_id;
  if (existing.entry_type === 'page' && fields?.parent !== undefined) {
    parentId = fields.parent || null;
  }

  // Keep the column deleteEntry checks in step with the page's layout
  const layoutId =
    existing.entry_type === 'page' ? fields.layout || null : existing.layout_id;

  run(
    `UPDATE entries SET fields = ?, slug = ?, parent_id = ?, layout_id = ?, status = 'pending', updated_at = ? WHERE id = ?`,
    [fieldsJson, updatedSlug, parentId, layoutId, now, id],
  );

  // Now recompute this entry's path and cascade to descendants
  if (existing.entry_type === 'page') {
    const updated = getEntry(id);
    const newPath = computePath(updated);
    run('UPDATE entries SET path = ? WHERE id = ?', [newPath, id]);
    recomputeDescendantPaths(id);
  }

  run(
    `INSERT INTO revisions (id, entry_id, fields, created_at)
     VALUES (?, ?, ?, ?)`,
    [generateId('rev'), id, fieldsJson, now],
  );

  return getEntry(id);
});

/**
 * Soft-delete an entry and cascading down any child pages it may have.
 * @param {string} id - Entry ID to delete
 * @returns {boolean} True if the entry was found and deleted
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

  const now = new Date().toISOString();

  const result = run(
    'UPDATE entries SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL',
    [now, id],
  );
  if (result.changes === 0) return false;

  // Pages: cascade soft-delete to all blocks belonging to this page
  if (existing.entry_type === 'page') {
    run(
      `UPDATE entries SET deleted_at = ?
       WHERE parent_id = ? AND entry_type IN ('block', 'container') AND deleted_at IS NULL`,
      [now, id],
    );
  }

  return true;
});

/**
 * Approve an entry (set status to 'approved').
 * @param {string} entryOrId - Entry or ID to approve
 * @returns {Entry|null} The updated entry, or null if not found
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

  // Page/layout approval cascades to their pending child blocks (both own
  // blocks via parent_id).
  const entry = getEntry(id);
  if (entry.entry_type === 'page' || entry.entry_type === 'layout') {
    const pendingBlocks = all(
      `SELECT id FROM entries
       WHERE parent_id = ? AND status = 'pending' AND deleted_at IS NULL`,
      [id],
    );
    for (const block of pendingBlocks) {
      approveEntry(block.id); // recurse — nested transactions are safe in better-sqlite3
    }
  }

  return getEntry(id);
});

/**
 * Recomputes all child paths when parent is modified
 * @param {string} pageId
 */
export function recomputeDescendantPaths(pageId) {
  const children = all(
    "SELECT * FROM entries WHERE parent_id = ? AND entry_type = 'page' AND deleted_at IS NULL",
    [pageId],
  );
  for (const child of children) {
    const parsed = getEntry(child.id);
    const newPath = computePath(parsed);
    run('UPDATE entries SET path = ? WHERE id = ?', [newPath, child.id]);
    recomputeDescendantPaths(child.id); // recurse
  }
}

/**
 * Returns the live page at `path` — one that has an approved revision to
 * render. Gates on `approved_revision_id`, NOT on `status` (ADR 001): saving an
 * edit sets status back to 'pending', so a status gate would take an already
 * published page offline the moment someone edits it. That's the "Modified"
 * state — live from its approved revision, with newer edits pending.
 *
 * The returned `fields` are the approved ones, never the draft.
 *
 * @param {string} path
 * @return {Entry}
 */
export function getEntryByPath(path) {
  const row = get(
    "SELECT * FROM entries WHERE path = ? AND entry_type = 'page' AND approved_revision_id IS NOT NULL AND deleted_at IS NULL",
    [path],
  );
  return row ? asLive(getEntry(row.id)) : null;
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

/** An entry as visitors see it: approved fields in place of the draft. */
function asLive(entry) {
  return { ...entry, fields: getApprovedFields(entry) };
}

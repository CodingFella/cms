// server/src/models/__tests__/entries.test.js
//
// Tests the entry CRUD layer against the spec.
// Sources: 08-storage.md (schema), 03-content-types.md (entryType/slug),
//          phase-1-plan.md (CRUD), adr/001-approved-revision-rendering.md (approval)
//
// Run: npx vitest run server/src/models/__tests__/entries.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';

import fs from 'node:fs';
import { initDatabase, run, get, all, generateId } from '../../db/index.js';
import { register, getType } from '../../types/registry.js';
import {
  createEntry,
  getEntry,
  listEntries,
  updateEntry,
  deleteEntry,
  approveEntry,
  getApprovedFields,
} from '../entries.js';

const TEST_DB = '../data/test-entries.db';

// ---------------------------------------------------------------------------
// Setup: init DB + register two content types (a block and a page)
// The spec says the Type Loader inserts content_types rows and registers types.
// We do it manually here to isolate the CRUD layer from the loader.
// ---------------------------------------------------------------------------

beforeAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);

  // Register a block type (hero)
  // 08-storage.md: content_types has id, name, entry_type
  const heroCtId = generateId('ct');
  run('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)', [
    heroCtId,
    'hero',
    'block',
  ]);

  register('hero', {
    id: heroCtId,
    name: 'hero',
    entryType: 'block',
    schema: {
      name: 'hero',
      entryType: 'block',
      display: { title: 'headline' },
      fields: {
        headline: { type: 'text', required: true },
        subhead: { type: 'text' },
        size: { type: 'enum', values: ['s', 'm'], default: 'm' },
      },
    },
  });

  // Register a page type (for slug tests)
  // 03-content-types.md: pages have slug config with source field
  const pageCtId = generateId('ct');
  run('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)', [
    pageCtId,
    'test-page',
    'page',
  ]);

  register('test-page', {
    id: pageCtId,
    name: 'test-page',
    entryType: 'page',
    schema: {
      name: 'test-page',
      entryType: 'page',
      slug: { source: 'title', editable: true },
      display: { title: 'title' },
      fields: {
        title: { type: 'text', required: true },
        parent: { type: 'reference', to: 'test-page' },
        body: { type: 'composition', allowedTypes: ['hero'] },
      },
    },
  });
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

// ===========================================================================
// BLOCK ENTRIES
// ===========================================================================

describe('Block entries', () => {
  // 08-storage.md: "Blocks and containers: NULL — they are identified by id, not slug."
  it('block entry has null slug', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Welcome' },
    });
    expect(entry.slug).toBe(null);
  });

  // 08-storage.md: "entry_type — denormalized from content_types.entry_type"
  it('block entry has entry_type = block', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'About Us' },
    });
    expect(entry.entry_type).toBe('block');
  });

  // 08-storage.md: "status TEXT NOT NULL DEFAULT 'pending'"
  it('starts with the defaults of its type, unless given other values', () => {
    const fields = (given) =>
      createEntry({ contentType: 'hero', fields: { headline: 'Hi', ...given } }).fields;
    expect(fields()).toEqual({ headline: 'Hi', size: 'm' });
    expect(fields({ size: 's' })).toEqual({ headline: 'Hi', size: 's' });
  });

  it('new entry defaults to pending status', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'New Block' },
    });
    expect(entry.status).toBe('pending');
  });

  // a new entry has no approved revision yet
  it('new entry has null approved_revision_id', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Not Yet Approved' },
    });
    const fetched = getEntry(entry.id);
    expect(fetched.approved_revision_id).toBe(null);
  });

  // Phase 1 changelog: "Two hero blocks with same headline → both succeed"
  // There is no slug constraint on blocks, so identical content is allowed.
  it('two blocks with the same headline coexist', () => {
    const a = createEntry({
      contentType: 'hero',
      fields: { headline: 'Identical' },
    });
    const b = createEntry({
      contentType: 'hero',
      fields: { headline: 'Identical' },
    });
    expect(a.id).not.toBe(b.id);
  });

  // phase-1-plan.md: "fields stored as JSON string. Serialize on write, deserialize on read."
  it('fields are deserialized on read', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Stored', subhead: 'As JSON' },
    });
    const fetched = getEntry(entry.id);
    expect(typeof fetched.fields).toBe('object');
    expect(fetched.fields.headline).toBe('Stored');
    expect(fetched.fields.subhead).toBe('As JSON');
  });

  // phase-1-plan.md: "Every create and update inserts a new row into revisions."
  it('creating an entry creates a revision', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Rev Test' },
    });
    const revisions = all('SELECT * FROM revisions WHERE entry_id = ?', [
      entry.id,
    ]);
    expect(revisions.length).toBe(1);
  });

  // 08-storage.md: "Revisions store full snapshots"
  it('revision contains a full field snapshot', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Snapshot', subhead: 'Full copy' },
    });
    const rev = get('SELECT * FROM revisions WHERE entry_id = ?', [entry.id]);
    const revFields = JSON.parse(rev.fields);
    expect(revFields.headline).toBe('Snapshot');
    expect(revFields.subhead).toBe('Full copy');
  });
});

// ===========================================================================
// PAGE ENTRIES
// ===========================================================================

describe('Page entries', () => {
  // 03-content-types.md: "slug — how slugs are derived. source is the field name to slugify from"
  it('page entry gets a slug derived from the source field', () => {
    const entry = createEntry({
      contentType: 'test-page',
      fields: { title: 'About Us' },
    });
    expect(entry.slug).toBe('about-us');
  });

  // 08-storage.md: entry_type denormalized from content_types
  it('page entry has entry_type = page', () => {
    const entry = createEntry({
      contentType: 'test-page',
      fields: { title: 'Contact' },
    });
    expect(entry.entry_type).toBe('page');
  });

  // 08-storage.md: partial unique index on (content_type_id, slug) for pages
  it('rejects duplicate page slugs at the data layer', () => {
    createEntry({ contentType: 'test-page', fields: { title: 'Services' } });

    expect(() => {
      createEntry({ contentType: 'test-page', fields: { title: 'Services' } });
    }).toThrow();
  });

  it('blocks with identical fields do not conflict', () => {
    const a = createEntry({
      contentType: 'hero',
      fields: { headline: 'Same' },
    });
    const b = createEntry({
      contentType: 'hero',
      fields: { headline: 'Same' },
    });
    expect(a.id).not.toBe(b.id);
  });

  it('page with parent has correct parent_id and path', () => {
    const about = createEntry({
      contentType: 'test-page',
      fields: { title: 'About' },
    });
    const team = createEntry({
      contentType: 'test-page',
      fields: { title: 'Team', parent: about.id },
    });

    expect(team.parent_id).toBe(about.id);
    expect(team.path).toBe('/about/team');
  });
});

// ===========================================================================
// GET / LIST
// ===========================================================================

describe('Reading entries', () => {
  // phase-1-plan.md: "getEntry(id) → returns one entry with parsed fields JSON"
  it('getEntry returns entry by id with parsed fields', () => {
    const created = createEntry({
      contentType: 'hero',
      fields: { headline: 'Findable' },
    });
    const found = getEntry(created.id);
    expect(found.id).toBe(created.id);
    expect(found.fields.headline).toBe('Findable');
  });

  // phase-1-plan.md: getEntry with unknown id
  it('getEntry returns null for unknown id', () => {
    const found = getEntry('nonexistent_id');
    expect(found).toBeNull();
  });

  // phase-1-plan.md: "listEntries(contentType, { status, limit, offset }) → returns array"
  it('listEntries returns entries of the given type', () => {
    const entries = listEntries('hero');
    expect(Array.isArray(entries)).toBeTruthy();
    expect(entries.length > 0).toBeTruthy();
    for (const e of entries) {
      expect(e.entry_type).toBe('block');
    }
  });

  // 08-storage.md: deleted_at filtering
  it('listEntries excludes soft-deleted entries', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'To Delete' },
    });
    deleteEntry(entry.id);
    const entries = listEntries('hero');
    const found = entries.find((e) => e.id === entry.id);
    expect(found).toBe(undefined);
  });

  // Filter by status
  it('listEntries can filter by status', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Status Filter' },
    });
    const pending = listEntries('hero', { status: 'pending' });
    expect(pending.some((e) => e.id === entry.id)).toBeTruthy();
    const approved = listEntries('hero', { status: 'approved' });
    expect(!approved.some((e) => e.id === entry.id)).toBeTruthy();
  });
});

// ===========================================================================
// UPDATE
// ===========================================================================

describe('Updating entries', () => {
  // phase-1-plan.md: "updateEntry(id, { fields }) → updates entry, creates new revision"
  it('updateEntry changes fields and creates a new revision', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Original', subhead: 'V1' },
    });

    const updated = updateEntry(entry.id, {
      fields: { headline: 'Updated', subhead: 'V2' },
    });

    expect(updated.fields.headline).toBe('Updated');

    const revisions = all(
      'SELECT * FROM revisions WHERE entry_id = ? ORDER BY created_at',
      [entry.id],
    );
    // One from create + one from update
    expect(revisions.length).toBe(2);
  });

  // 08-storage.md: updated_at should change
  it('updateEntry advances updated_at', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Timestamp Test' },
    });
    const original = getEntry(entry.id);

    const updated = updateEntry(entry.id, {
      fields: { headline: 'Timestamp Changed' },
    });

    // updated_at should be >= original (they might be the same second in fast tests)
    expect(updated.updated_at >= original.updated_at).toBeTruthy();
  });

  // 08-storage.md: revision stores full snapshot, not a diff
  it('each revision is a full snapshot of fields', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'A', subhead: 'B' },
    });
    updateEntry(entry.id, { fields: { headline: 'C', subhead: 'D' } });

    const revisions = all(
      'SELECT * FROM revisions WHERE entry_id = ? ORDER BY created_at',
      [entry.id],
    );
    const first = JSON.parse(revisions[0].fields);
    const second = JSON.parse(revisions[1].fields);

    expect(first.headline).toBe('A');
    expect(first.subhead).toBe('B');
    expect(second.headline).toBe('C');
    expect(second.subhead).toBe('D');
  });

  // editing always sets status back to 'pending'
  it('updating an approved entry sets status back to pending', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Will Be Approved' },
    });
    approveEntry(entry.id);
    expect(getEntry(entry.id).status).toBe('approved');

    updateEntry(entry.id, { fields: { headline: 'Now Edited' } });
    expect(getEntry(entry.id).status).toBe('pending');
  });

  // editing does NOT clear approved_revision_id — the old version
  // stays live until re-approval.
  it('updating an approved entry preserves approved_revision_id', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Live Version' },
    });
    approveEntry(entry.id);
    const liveRevision = getEntry(entry.id).approved_revision_id;

    updateEntry(entry.id, { fields: { headline: 'Draft Version' } });

    // The pointer is unchanged — old version is still live
    expect(getEntry(entry.id).approved_revision_id).toBe(liveRevision);
  });

  // Fields are REPLACED, not merged — omitted fields are dropped.
  it('updateEntry replaces fields rather than merging', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Has Both', subhead: 'Original Sub' },
    });

    // Update with only headline — subhead should be gone (full replace)
    updateEntry(entry.id, { fields: { headline: 'Only Headline' } });

    const fetched = getEntry(entry.id);
    expect(fetched.fields.headline).toBe('Only Headline');
    expect(fetched.fields.subhead).toBe(undefined);
  });

  // fields is required — calling without it throws
  it('updateEntry throws when fields is missing', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Needs Fields' },
    });

    expect(() => updateEntry(entry.id, { slug: 'no-fields' })).toThrow();
  });
});

// ===========================================================================
// APPROVAL (Approved-Revision Rendering)
// ===========================================================================

describe('Approving entries', () => {
  // approve sets status, approved_at, and points approved_revision_id
  // at the latest revision.
  it('approve sets status, approved_at, and approved_revision_id', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Approve Me' },
    });

    const approved = approveEntry(entry.id);

    expect(approved.status).toBe('approved');
    expect(approved.approved_at).not.toBe(null);
    expect(approved.approved_revision_id).not.toBe(null);
  });

  // the approved revision is the latest one at approval time
  it('approved_revision_id points at the latest revision', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'V1' },
    });
    const latestRev = get(
      'SELECT id FROM revisions WHERE entry_id = ? ORDER BY created_at DESC LIMIT 1',
      [entry.id],
    );

    const approved = approveEntry(entry.id);
    expect(approved.approved_revision_id).toBe(latestRev.id);
  });

  // approveEntry accepts an entry object as well as an id
  it('approve accepts an entry object or an id', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'By Object' },
    });
    const approved = approveEntry(entry); // pass the object
    expect(approved.status).toBe('approved');
  });

  // An entry with no revisions cannot be approved (defensive guard)
  // (Shouldn't happen in practice — every create makes a revision.)
  it('approving a nonexistent entry returns null', () => {
    const result = approveEntry('nonexistent_id');
    expect(result).toBeNull();
  });
});

// ===========================================================================
// DRAFT vs LIVE
// ===========================================================================

describe('Draft vs live fields', () => {
  // getApprovedFields returns null before first approval
  it('getApprovedFields returns null for an unapproved entry', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Draft Only' },
    });
    expect(getApprovedFields(getEntry(entry.id))).toBeNull();
  });

  // after approval, getApprovedFields returns the approved snapshot
  it('getApprovedFields returns the approved snapshot', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Live Headline' },
    });
    approveEntry(entry.id);

    const approvedFields = getApprovedFields(getEntry(entry.id));
    expect(approvedFields.headline).toBe('Live Headline');
  });

  it('editing an approved entry keeps the previous version live', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Original Live' },
    });
    approveEntry(entry.id);

    // Edit without re-approving
    updateEntry(entry.id, { fields: { headline: 'New Draft' } });

    const fetched = getEntry(entry.id);
    // Draft state reflects the edit
    expect(fetched.fields.headline).toBe('New Draft');
    // Status is back to pending
    expect(fetched.status).toBe('pending');
    // But the LIVE (approved) version is still the original
    expect(getApprovedFields(fetched).headline).toBe('Original Live');
  });

  it('re-approving makes the new draft live', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'First' },
    });
    approveEntry(entry.id);
    updateEntry(entry.id, { fields: { headline: 'Second' } });

    // Before re-approval, live is still "First"
    expect(getApprovedFields(getEntry(entry.id)).headline).toBe('First');

    // Re-approve
    approveEntry(entry.id);

    // Now live is "Second"
    expect(getApprovedFields(getEntry(entry.id)).headline).toBe('Second');
  });
});

// ===========================================================================
// PAGE APPROVAL CASCADE
// ===========================================================================

describe('Page approval cascade', () => {
  // approving a page approves all its pending blocks
  it('approving a page approves its pending blocks', () => {
    const page = createEntry({
      contentType: 'test-page',
      fields: { title: 'Cascade Page' },
    });

    // Create blocks belonging to the page (parent_id set directly for the test)
    const block1 = createEntry({
      contentType: 'hero',
      fields: { headline: 'Block 1' },
    });
    const block2 = createEntry({
      contentType: 'hero',
      fields: { headline: 'Block 2' },
    });
    run('UPDATE entries SET parent_id = ? WHERE id IN (?, ?)', [
      page.id,
      block1.id,
      block2.id,
    ]);

    // All three are pending
    expect(getEntry(page.id).status).toBe('pending');
    expect(getEntry(block1.id).status).toBe('pending');
    expect(getEntry(block2.id).status).toBe('pending');

    // Approve the page → cascade to blocks
    approveEntry(page.id);

    expect(getEntry(page.id).status).toBe('approved');
    expect(getEntry(block1.id).status).toBe('approved');
    expect(getEntry(block2.id).status).toBe('approved');
  });

  // Cascade also sets approved_revision_id on the blocks
  it('cascaded blocks get an approved_revision_id', () => {
    const page = createEntry({
      contentType: 'test-page',
      fields: { title: 'Cascade Page 2' },
    });
    const block = createEntry({
      contentType: 'hero',
      fields: { headline: 'Cascade Block' },
    });
    run('UPDATE entries SET parent_id = ? WHERE id = ?', [page.id, block.id]);

    approveEntry(page.id);

    expect(getEntry(block.id).approved_revision_id).not.toBe(null);
  });

  it('approving a page publishes newer edits to a live block', () => {
    const page = createEntry({
      contentType: 'test-page',
      fields: { title: 'Cascade Page 3' },
    });
    const block = createEntry({
      contentType: 'hero',
      fields: { headline: 'Already Live' },
    });
    run('UPDATE entries SET parent_id = ? WHERE id = ?', [page.id, block.id]);

    // Approve the block first, then edit it (now pending with a newer draft)
    approveEntry(block.id);
    updateEntry(block.id, { fields: { headline: 'Edited Draft' } });
    const revBeforePageApproval = getEntry(block.id).approved_revision_id;

    approveEntry(page.id);

    expect(getApprovedFields(getEntry(block.id)).headline).toBe('Edited Draft');
    expect(getEntry(block.id).approved_revision_id).not.toBe(
      revBeforePageApproval,
    );
  });

  // Child pages also have parent_id set, but are published on their own.
  it('approving a page leaves its child pages alone', () => {
    const parent = createEntry({ contentType: 'test-page', fields: { title: 'Parent Alone' } });
    const child = createEntry({
      contentType: 'test-page',
      fields: { title: 'Child Draft', parent: parent.id },
    });
    const approved = approveEntry(parent.id);
    expect(approved.unpublished_changes).toBe(false);
    expect(getEntry(child.id).approved_revision_id).toBeNull();
  });

  it('a page has unpublished changes while one of its blocks does', () => {
    const page = createEntry({ contentType: 'test-page', fields: { title: 'Whole Page' } });
    const block = createEntry({
      contentType: 'hero',
      fields: { headline: 'One' },
      parentId: page.id,
    });
    const changed = () => getEntry(page.id).unpublished_changes;
    expect(changed()).toBe(true);
    approveEntry(page.id);
    expect(changed()).toBe(false);
    updateEntry(block.id, { fields: { headline: 'Two' } });
    expect(changed()).toBe(true);
    approveEntry(page.id);
    expect(changed()).toBe(false);
    expect(getEntry(block.id)).not.toHaveProperty('unpublished_changes');
  });
});

// ===========================================================================
// SOFT DELETE
// ===========================================================================

describe('Soft delete', () => {
  // 08-storage.md: "deleted_at — soft-delete timestamp. Non-null entries are hidden"
  it('deleteEntry sets deleted_at', () => {
    const entry = createEntry({
      contentType: 'hero',
      fields: { headline: 'Delete Me' },
    });
    deleteEntry(entry.id);

    // Read raw from DB (getEntry filters deleted)
    const raw = get('SELECT * FROM entries WHERE id = ?', [entry.id]);
    expect(raw.deleted_at !== null).toBeTruthy();
  });

  // 08-storage.md: partial unique index excludes deleted entries
  // "Soft-deleted pages don't block slug reuse"
  it('soft-deleted page slug can be reused', () => {
    const first = createEntry({
      contentType: 'test-page',
      fields: { title: 'Reusable Slug' },
    });
    deleteEntry(first.id);

    // Creating another page with the same title should succeed
    const second = createEntry({
      contentType: 'test-page',
      fields: { title: 'Reusable Slug' },
    });
    expect(second.slug).toBe('reusable-slug');
  });
});
// server/src/models/entries.test.js
import { initDatabase, run, get } from '../db/index.js';
import { 
  createEntry, 
  getEntry, 
  getEntryBySlug, 
  listEntries, 
  updateEntry, 
  deleteEntry, 
  approveEntry 
} from './entries.js';
import { vi, describe, beforeAll, beforeEach, it, expect } from 'vitest';

// 1. Mock the types/registry module
vi.mock('../types/registry.js', () => ({
  getType: vi.fn()
}));

import { getType } from '../types/registry.js';

describe('Entries Model Layer', () => {
  
  beforeAll(() => {
    // Spin up an isolated test database instance
    initDatabase(':memory:');

    // Recreate the schemas matching your initial migrations
    run(`
      CREATE TABLE IF NOT EXISTS content_types (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL
      )
    `);

    run(`
      CREATE TABLE IF NOT EXISTS entries (
        id TEXT PRIMARY KEY,
        content_type_id TEXT NOT NULL,
        slug TEXT NOT NULL,
        status TEXT NOT NULL,
        fields TEXT NOT NULL,
        path TEXT,
        parent_id TEXT,
        layout_id TEXT,
        overrides TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        approved_at TEXT,
        deleted_at TEXT,
        FOREIGN KEY (content_type_id) REFERENCES content_types(id)
      )
    `);

    run(`
      CREATE TABLE IF NOT EXISTS revisions (
        id TEXT PRIMARY KEY,
        entry_id TEXT NOT NULL,
        fields TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (entry_id) REFERENCES entries(id)
      )
    `);

    // Seed the foundational content types ONCE for the whole suite
    run(`INSERT INTO content_types (id, name) VALUES ('ct_blog-post', 'Blog Post')`);
    run(`INSERT INTO content_types (id, name) VALUES ('ct_page', 'Page')`);
    run(`INSERT INTO content_types (id, name) VALUES ('ct_item', 'Item')`);
    run(`INSERT INTO content_types (id, name) VALUES ('ct_post', 'Post')`);
  });

  beforeEach(() => {
    // CRITICAL: Turn off foreign keys temporarily so we can clear tables out of order
    run('PRAGMA foreign_keys = OFF;');
    run('DELETE FROM entries');
    run('DELETE FROM revisions');
    // Re-enable them so our actual code code logic is strictly validated
    run('PRAGMA foreign_keys = ON;');
    
    vi.clearAllMocks();
  });

  // ===========================================================================
  // Creation & Slugs
  // ===========================================================================

  describe('createEntry()', () => {
    it('should successfully save a valid entry and generate an implicit slug', () => {
      getType.mockReturnValue({
        id: 'ct_blog-post',
        schema: { slug: { source: 'title' } }
      });

      const entry = createEntry({
        contentType: 'blog-post',
        fields: { title: 'Hello World!', content: 'Testing framework build' }
      });

      expect(entry.id).toContain('ent_');
      expect(entry.slug).toBe('hello-world');
      expect(entry.status).toBe('pending');

      const saved = getEntry(entry.id);
      expect(saved).toBeDefined();
      expect(saved.fields.title).toBe('Hello World!');
    });

    it('should generate an entry revision on creation', () => {
      getType.mockReturnValue({
        id: 'ct_page',
        schema: { slug: { source: 'name' } }
      });

      const entry = createEntry({
        contentType: 'page',
        fields: { name: 'Homepage' }
      });

      const revision = get('SELECT * FROM revisions WHERE entry_id = ?', [entry.id]);
      expect(revision).toBeDefined();
      expect(revision.entry_id).toBe(entry.id);
    });

    it('should crash if the content type is missing from the registry', () => {
      getType.mockReturnValue(null);

      expect(() => {
        createEntry({ contentType: 'ghost-type', fields: {} });
      }).toThrow('Unknown content type: ghost-type');
    });
  });

  // ===========================================================================
  // Fetching & Content Discovery
  // ===========================================================================

  describe('getEntry() & getEntryBySlug()', () => {
    it('should return null if an entry is soft-deleted', () => {
      getType.mockReturnValue({ id: 'ct_blog-post', schema: {} });
      const entry = createEntry({ contentType: 'blog-post', fields: {}, slug: 'secret-doc' });

      deleteEntry(entry.id);

      expect(getEntry(entry.id)).toBeNull();
      expect(getEntryBySlug('blog-post', 'secret-doc')).toBeNull();
    });
  });

  describe('listEntries()', () => {
    it('should cleanly sort and filter records by status conditions', () => {
      getType.mockReturnValue({ id: 'ct_item', schema: {} });
      
      const e1 = createEntry({ contentType: 'item', fields: {}, slug: 'one' });
      const e2 = createEntry({ contentType: 'item', fields: {}, slug: 'two' });
      
      approveEntry(e2.id); 

      const pendingItems = listEntries('item', { status: 'pending' });
      const approvedItems = listEntries('item', { status: 'approved' });

      expect(pendingItems).toHaveLength(1);
      expect(pendingItems[0].id).toBe(e1.id);

      expect(approvedItems).toHaveLength(1);
      expect(approvedItems[0].id).toBe(e2.id);
    });
  });

  // ===========================================================================
  // Mutations & State Changes
  // ===========================================================================

  describe('updateEntry()', () => {
    it('should modify values and spawn a distinct new revision row', () => {
      getType.mockReturnValue({ id: 'ct_post', schema: {} });
      const entry = createEntry({ contentType: 'post', fields: { v: 1 }, slug: 'patch-test' });

      const updated = updateEntry(entry.id, { fields: { v: 2 } });
      expect(updated.fields.v).toBe(2);

      const totalRevisions = get('SELECT COUNT(*) as count FROM revisions WHERE entry_id = ?', [entry.id]);
      expect(totalRevisions.count).toBe(2);
    });
  });

  describe('approveEntry()', () => {
    it('should update status and stamp validation markers', () => {
      getType.mockReturnValue({ id: 'ct_post', schema: {} });
      const entry = createEntry({ contentType: 'post', fields: {}, slug: 'go-live' });

      const approved = approveEntry(entry.id);
      
      expect(approved.status).toBe('approved');
      expect(approved.approved_at).not.toBeNull();
      expect(typeof approved.approved_at).toBe('string');
    });
  });
});
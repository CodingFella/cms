// server/src/db/index.test.js
import { initDatabase, run, get, all, generateId } from './index.js';
import path from 'path';
import fs from 'fs';

describe('Database Layer Integration Tests', () => {
    // Using an in-memory SQLite database ensures tests run blazingly fast in isolation
    const testDbPath = ':memory:';

    beforeAll(() => {
        // 1. Initialize the database and run the migrations
        initDatabase(testDbPath);

        // 2. Setup a dummy table if your 0001-initial-schema.sql doesn't provide one
        // (Replace this or remove this if your migration already creates a usable table)
        try {
            run(`
        CREATE TABLE IF NOT EXISTS test_entries (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          status TEXT DEFAULT 'draft'
        )
      `);
        } catch (err) {
            // If the table already exists via migration, ignore the error
        }
    });

    beforeEach(() => {
        // Clear out any test data between tests so assertions don't leak state
        run('DELETE FROM test_entries');
    });

    it('should successfully execute a statement and insert data', () => {
        const id = generateId('test');
        const result = run(
            'INSERT INTO test_entries (id, title, status) VALUES (?, ?, ?)',
            [id, 'My First AI Blog Post', 'published']
        );

        // better-sqlite3 returns changes and lastInsertRowid
        expect(result.changes).toBe(1);
    });

    it('should fetch a single row using get()', () => {
        const id = generateId('test');
        run('INSERT INTO test_entries (id, title) VALUES (?, ?)', [id, 'Unique Title']);

        const row = get('SELECT * FROM test_entries WHERE id = ?', [id]);

        expect(row).toBeDefined();
        expect(row.title).toBe('Unique Title');
        expect(row.status).toBe('draft'); // Testing your default value constraints
    });

    it('should fetch multiple rows using all()', () => {
        run('INSERT INTO test_entries (id, title) VALUES (?, ?)', [generateId('test'), 'Post A']);
        run('INSERT INTO test_entries (id, title) VALUES (?, ?)', [generateId('test'), 'Post B']);

        const rows = all('SELECT * FROM test_entries ORDER BY title ASC');

        expect(rows).toHaveLength(2);
        expect(rows[0].title).toBe('Post A');
        expect(rows[1].title).toBe('Post B');
    });

    it('should generate a structured unique ID with the requested prefix', () => {
        const prefix = 'doc';
        const id = generateId(prefix);

        expect(id).toContain(`${prefix}_`);
        expect(id.length).toBeGreaterThan(prefix.length + 1);
    });
});
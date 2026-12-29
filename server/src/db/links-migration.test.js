// server/src/db/links-migration.test.js
// Migration 0007 makes the entries table anew, so nothing may get lost.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { all, get, initDatabase, run } from './index.js';

it('keeps every entry and what refers to it, and then allows links', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-links-'));
  const file = path.join(temp, 'test.db');
  const migrations = new URL('./migrations/', import.meta.url);
  const old = new Database(file);
  for (const name of fs.readdirSync(migrations).sort()) {
    if (parseInt(name, 10) < 7) old.exec(fs.readFileSync(new URL(name, migrations), 'utf-8'));
  }
  old.pragma('user_version = 6');
  old.exec(`
    INSERT INTO content_types (id, name, entry_type) VALUES ('ct', 'page', 'page');
    INSERT INTO entries (id, content_type_id, entry_type, slug, path, position, live_path)
      VALUES ('a', 'ct', 'page', 'a', '/a', 2, '/a');
    INSERT INTO entries (id, content_type_id, entry_type, slug, parent_id, live_parent_id, fields)
      VALUES ('b', 'ct', 'page', 'b', 'a', 'a', '{"title":"B"}');
    INSERT INTO revisions (id, entry_id, fields) VALUES ('r', 'a', '{}');
    UPDATE entries SET approved_revision_id = 'r' WHERE id = 'a';
  `);
  const before = old.prepare('SELECT * FROM entries ORDER BY id').all();
  old.close();

  initDatabase(file);
  expect(all('SELECT * FROM entries ORDER BY id')).toEqual(
    before.map((row) => ({ ...row, collection: null })), // since 0012
  );
  expect(get('PRAGMA foreign_keys').foreign_keys).toBe(1);
  run("INSERT INTO entries (id, content_type_id, entry_type, parent_id) VALUES ('l', 'ct', 'link', 'a')");
  // Old revisions still point at the table, not at the one it replaced.
  expect(() => run("INSERT INTO revisions (id, entry_id, fields) VALUES ('x', 'none', '{}')")).toThrow();
  run("INSERT INTO revisions (id, entry_id, fields) VALUES ('y', 'l', '{}')");
  fs.rmSync(temp, { recursive: true, force: true });
});

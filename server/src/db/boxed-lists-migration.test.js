// server/src/db/boxed-lists-migration.test.js
// Migration 0020 calls the "cards" of stories and people "boxed".

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('renames the style and sets the columns, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 20));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  const types = ['people-list', 'story-list', 'policy-list'];
  for (const name of types) addType.run(name, name, 'block');
  const addEntry = db.prepare(
    "INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)",
  );
  const addRevision = db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)');
  const add = (id, type, fields) => {
    addEntry.run(id, type, JSON.stringify(fields));
    addRevision.run(id, id, JSON.stringify(fields));
  };
  add('people', 'people-list', { style: 'cards', columns: '1', count: 5 });
  add('unset', 'story-list', { count: 3 });
  add('directory', 'people-list', { style: 'list' });
  add('contacts', 'people-list', { style: 'portraits', columns: '2' });
  add('archive', 'story-list', { style: 'list' });
  add('policies', 'policy-list', { style: 'cards' });

  migrate(files.filter((f) => parseInt(f, 10) === 20));
  for (const table of ['entries', 'revisions']) {
    const fields = (id) => JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
    expect(fields('people')).toEqual({ style: 'boxed', columns: '4', count: 5 });
    expect(fields('unset')).toEqual({ style: 'boxed', columns: '4', count: 3 });
    expect(fields('directory')).toEqual({ style: 'list', columns: '1' });
    expect(fields('contacts')).toEqual({ style: 'portraits', columns: '2' });
    expect(fields('archive')).toEqual({ style: 'list' });
    expect(fields('policies')).toEqual({ style: 'cards' });
  }
});

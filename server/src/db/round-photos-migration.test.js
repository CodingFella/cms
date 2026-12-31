// server/src/db/round-photos-migration.test.js
// Migration 0023 renames the round portraits, and gives lists of links their columns.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('renames round portraits and sets the columns of links, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 23));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['people-list', 'story-list', 'policy-list']) addType.run(name, name, 'block');
  const add = (id, type, fields) => {
    db.prepare("INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)").run(id, type, JSON.stringify(fields));
    db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(id, id, JSON.stringify(fields));
  };
  add('contacts', 'people-list', { style: 'portraits', columns: '1' });
  add('names', 'people-list', { style: 'links', columns: '3' });
  add('latest', 'story-list', { style: 'links' });
  add('team', 'people-list', { style: 'boxed', columns: '3' });
  add('policies', 'policy-list', { style: 'links' });

  migrate(files.filter((f) => parseInt(f, 10) === 23));
  for (const table of ['entries', 'revisions']) {
    const fields = (id) => JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
    expect(fields('contacts')).toEqual({ style: 'round', columns: '1' });
    expect(fields('names')).toEqual({ style: 'links', columns: '4' });
    expect(fields('latest')).toEqual({ style: 'links', columns: '1' });
    expect(fields('team')).toEqual({ style: 'boxed', columns: '3' });
    expect(fields('policies')).toEqual({ style: 'links' });
  }
});

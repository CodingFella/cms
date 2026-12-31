// server/src/db/photos-beside-text-migration.test.js
// Migration 0022 makes one style of the lists and the large portraits.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('puts photos beside the text, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 22));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['people-list', 'story-list', 'policy-list']) addType.run(name, name, 'block');
  const add = (id, type, fields) => {
    db.prepare("INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)").run(id, type, JSON.stringify(fields));
    db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(id, id, JSON.stringify(fields));
  };
  add('directory', 'people-list', { style: 'list', columns: '2' });
  add('profiles', 'people-list', { style: 'large', columns: '3' });
  add('archive', 'story-list', { style: 'list', columns: '3' });
  add('contacts', 'people-list', { style: 'portraits', columns: '2' });
  add('policies', 'policy-list', { style: 'list' });

  migrate(files.filter((f) => parseInt(f, 10) === 22));
  for (const table of ['entries', 'revisions']) {
    const fields = (id) => JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
    expect(fields('directory')).toEqual({ style: 'beside', columns: '2', photoSize: 'small' });
    expect(fields('profiles')).toEqual({ style: 'beside', columns: '1', photoSize: 'large' });
    expect(fields('archive')).toEqual({ style: 'beside', columns: '1', photoSize: 'small' });
    expect(fields('contacts')).toEqual({ style: 'portraits', columns: '2' });
    expect(fields('policies')).toEqual({ style: 'list' });
  }
});

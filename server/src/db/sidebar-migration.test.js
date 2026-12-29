// server/src/db/sidebar-migration.test.js
// Migration 0005 moves sidebar blocks out of a page's body.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('moves side blocks into the sidebar, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 5));

  const row = (blockId) => ({ row: [{ blockId, span: 12 }] });
  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  addType.run('ct_page', 'page', 'page');
  for (const name of ['sidebar', 'side-card', 'hero']) addType.run(`ct_${name}`, name, 'block');
  const add = db.prepare(
    'INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, ?, ?)',
  );
  add.run('hero', 'ct_hero', 'block', '{}');
  add.run('links', 'ct_sidebar', 'block', '{}');
  add.run('card', 'ct_side-card', 'block', '{}');
  const plain = { title: 'Plain', body: [row('hero')] };
  const draft = { title: 'Draft', body: [row('card'), row('hero'), row('links'), { row: [] }] };
  add.run('plain', 'ct_page', 'page', JSON.stringify(plain));
  add.run('page', 'ct_page', 'page', JSON.stringify(draft));
  db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(
    'rev',
    'page',
    JSON.stringify({ title: 'Live', body: [row('links')] }),
  );

  migrate(files.filter((f) => parseInt(f, 10) === 5));
  const fieldsOf = (table, id) =>
    JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
  expect(fieldsOf('entries', 'plain')).toEqual(plain);
  expect(fieldsOf('entries', 'page')).toEqual({
    title: 'Draft',
    hasSidebar: true,
    sidebar: [row('card'), row('links')],
    body: [row('hero'), { row: [] }],
  });
  expect(fieldsOf('revisions', 'rev')).toEqual({
    title: 'Live',
    hasSidebar: true,
    sidebar: [row('links')],
    body: [],
  });
});

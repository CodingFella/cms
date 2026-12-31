// server/src/db/accordion-content-migration.test.js
// Migration 0019 turns the text of accordion items into content.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('wraps the text of each item, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 19));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['accordion', 'intro-band']) addType.run(`ct_${name}`, name, 'block');
  const add = db.prepare(
    "INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)",
  );
  const heading = { text: 'Say "hi"', level: 'h2' };
  const fields = {
    allowMultipleOpen: true,
    items: [
      { heading, body: '<p>A "quoted" <a href="/x">link</a></p>', openByDefault: false },
      { heading, body: '' },
      { heading },
      { heading, body: [{ text: '<p>Done</p>' }] },
    ],
  };
  add.run('one', 'ct_accordion', JSON.stringify(fields));
  add.run('empty', 'ct_accordion', JSON.stringify({ allowMultipleOpen: false }));
  add.run('other', 'ct_intro-band', JSON.stringify(fields));
  db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(
    'rev',
    'one',
    JSON.stringify({ items: [{ heading, body: '<p>Live</p>' }] }),
  );

  migrate(files.filter((f) => parseInt(f, 10) === 19));
  const read = (table, id) =>
    JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
  expect(read('entries', 'one')).toEqual({
    allowMultipleOpen: true,
    items: [
      { heading, body: [{ text: '<p>A "quoted" <a href="/x">link</a></p>' }], openByDefault: false },
      { heading, body: [] },
      { heading },
      { heading, body: [{ text: '<p>Done</p>' }] },
    ],
  });
  expect(read('revisions', 'rev').items).toEqual([{ heading, body: [{ text: '<p>Live</p>' }] }]);
  expect(read('entries', 'empty')).toEqual({ allowMultipleOpen: false });
  expect(read('entries', 'other')).toEqual(fields);
});

// server/src/db/cta-buttons-migration.test.js
// Migration 0016 turns the one button of a call to action into a list.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('moves the button into the list, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 16));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['cta-band', 'hero']) addType.run(`ct_${name}`, name, 'block');
  const add = db.prepare(
    "INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)",
  );
  const button = { headline: 'Hi', buttonText: 'Go "now"', buttonUrl: '/go' };
  add.run('band', 'ct_cta-band', JSON.stringify(button));
  add.run('none', 'ct_cta-band', JSON.stringify({ headline: 'Hi', buttonText: '' }));
  add.run('hero', 'ct_hero', JSON.stringify(button));
  db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(
    'rev',
    'band',
    JSON.stringify({ ...button, buttonText: 'Live' }),
  );

  migrate(files.filter((f) => parseInt(f, 10) === 16));
  const fields = (table, id) =>
    JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
  expect(fields('entries', 'band')).toEqual({
    headline: 'Hi',
    buttons: [{ label: 'Go "now"', url: '/go' }],
  });
  expect(fields('revisions', 'rev').buttons).toEqual([{ label: 'Live', url: '/go' }]);
  expect(fields('entries', 'none')).toEqual({ headline: 'Hi' });
  expect(fields('entries', 'hero')).toEqual(button);
});

// server/src/db/lead-migration.test.js
// Migration 0008 turns intro blocks into lead paragraphs.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('turns intros into lead text in place, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 8));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['intro', 'rich-text-section', 'hero']) addType.run(`ct_${name}`, name, 'block');
  const add = db.prepare(
    'INSERT INTO entries (id, content_type_id, entry_type, status, fields) VALUES (?, ?, ?, ?, ?)',
  );
  add.run('intro', 'ct_intro', 'block', 'pending', JSON.stringify({ text: 'R&D <b> "now"' }));
  add.run('empty', 'ct_intro', 'block', 'pending', '{}');
  add.run('hero', 'ct_hero', 'block', 'approved', JSON.stringify({ text: 'Hero' }));
  const addRevision = db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)');
  addRevision.run('rev', 'intro', JSON.stringify({ text: 'Live' }));
  addRevision.run('hero-rev', 'hero', JSON.stringify({ text: 'Hero' }));

  migrate(files.filter((f) => parseInt(f, 10) === 8));
  const row = (table, id) => {
    const found = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
    return { ...found, fields: JSON.parse(found.fields) };
  };
  expect(row('entries', 'intro')).toMatchObject({
    content_type_id: 'ct_rich-text-section',
    status: 'pending',
    fields: { body: '<p class="lead">R&amp;D &lt;b&gt; "now"</p>', maxWidth: 'narrow' },
  });
  expect(row('revisions', 'rev').fields.body).toBe('<p class="lead">Live</p>');
  expect(row('entries', 'empty').fields.body).toBe('');
  expect(row('entries', 'hero').fields).toEqual({ text: 'Hero' });
  expect(row('revisions', 'hero-rev').fields).toEqual({ text: 'Hero' });
  expect(db.prepare("SELECT id FROM content_types WHERE name = 'intro'").get()).toBeUndefined();
});

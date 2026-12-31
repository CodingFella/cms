// server/src/db/framed-cards-migration.test.js
// Migration 0021 gives cards without a box one style, and keeps square photos square.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('makes plain and unframed cards framed, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 21));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['cards', 'split-display']) addType.run(name, name, 'block');
  const addMedia = db.prepare(
    `INSERT INTO media (id, filename, extension, size, width, height, variant_widths, created_at, updated_at)
     VALUES (?, 'a.png', 'png', 1, ?, ?, '[]', '', '')`,
  );
  addMedia.run('face', 250, 250);
  addMedia.run('wide', 760, 506);
  const add = (id, type, style, images) => {
    const fields = JSON.stringify({ style, items: images.map((image) => ({ ...(image !== null && { image }) })) });
    db.prepare("INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)").run(id, type, fields);
    db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(id, id, fields);
  };
  add('plain', 'cards', 'plain', ['face']);
  add('faces', 'cards', 'unframed', ['face', null, '', 'face']);
  add('mixed', 'cards', 'unframed', ['face', 'wide']);
  add('deleted', 'cards', 'unframed', ['face', 'gone']);
  add('none', 'cards', 'unframed', [null]);
  add('tile', 'cards', 'tile', ['face']);
  add('split', 'split-display', 'plain', ['face']);

  migrate(files.filter((f) => parseInt(f, 10) === 21));
  for (const table of ['entries', 'revisions']) {
    const look = (id) => {
      const { style, photoShape } = JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
      return [style, photoShape];
    };
    expect(look('plain')).toEqual(['framed', undefined]);
    expect(look('faces')).toEqual(['framed', 'square']);
    for (const id of ['mixed', 'deleted', 'none']) expect(look(id)).toEqual(['framed', undefined]);
    expect(look('tile')).toEqual(['tile', undefined]);
    expect(look('split')).toEqual(['plain', undefined]);
  }
});

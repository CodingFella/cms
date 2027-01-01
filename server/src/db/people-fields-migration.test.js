// server/src/db/people-fields-migration.test.js
// Migration 0024 lets lists of people say what they show.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('keeps what each list showed, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 24));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  for (const name of ['people-list', 'program-list']) addType.run(name, name, 'block');
  const add = (id, type, fields) => {
    db.prepare("INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, 'block', ?)").run(id, type, JSON.stringify(fields));
    db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)').run(id, id, JSON.stringify(fields));
  };
  add('staff', 'people-list', { style: 'round', showSummary: false });
  add('students', 'people-list', { style: 'boxed', showSummary: true });
  add('fellows', 'people-list', { style: 'beside', showSummary: true });
  add('empty', 'people-list', {});
  add('majors', 'program-list', { style: 'boxed' });

  migrate(files.filter((f) => parseInt(f, 10) === 24));
  const base = ['nameDetails', 'classYear', 'jobTitle', 'department'];
  for (const table of ['entries', 'revisions']) {
    const fields = (id) => JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
    expect(fields('staff')).toEqual({ style: 'round', show: [...base, 'email', 'phone'] });
    expect(fields('students')).toEqual({ style: 'boxed', show: [...base, 'text'] });
    expect(fields('fellows')).toEqual({ style: 'beside', show: [...base, 'email', 'phone', 'text'] });
    expect(fields('empty')).toEqual({ show: base });
    expect(fields('majors')).toEqual({ style: 'boxed' });
  }
});

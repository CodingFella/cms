// server/src/db/sidebar-types-migration.test.js
// Migration 0010 turns `hasSidebar` into `sidebarType`.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('keeps what each page shows, in drafts and in every revision', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 10));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  addType.run('ct_page', 'page', 'page');
  addType.run('ct_layout', 'layout', 'layout');
  const sidebar = [{ row: [{ blockId: 'links', span: 12 }] }];
  const add = (id, type, fields) =>
    db
      .prepare('INSERT INTO entries (id, content_type_id, entry_type, fields) VALUES (?, ?, ?, ?)')
      .run(id, `ct_${type}`, type, JSON.stringify(fields));
  add('own', 'page', { title: 'Own', hasSidebar: true, sidebar });
  add('empty', 'page', { title: 'Empty', hasSidebar: true });
  add('off', 'page', { title: 'Off', hasSidebar: false, sidebar });
  add('never', 'page', { title: 'Never', body: [] });
  add('layout', 'layout', { name: 'Main' });
  const addRevision = db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)');
  addRevision.run('rev', 'off', JSON.stringify({ title: 'Was on', hasSidebar: true, sidebar }));
  addRevision.run('rev_layout', 'layout', JSON.stringify({ name: 'Main' }));

  migrate(files.filter((f) => parseInt(f, 10) === 10));
  const fieldsOf = (table, id) =>
    JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields);
  expect(fieldsOf('entries', 'own')).toEqual({ title: 'Own', sidebarType: 'menu', sidebar });
  expect(fieldsOf('entries', 'empty')).toEqual({ title: 'Empty', sidebarType: 'menu' });
  expect(fieldsOf('entries', 'off')).toEqual({ title: 'Off' });
  expect(fieldsOf('entries', 'never')).toEqual({ title: 'Never', body: [] });
  expect(fieldsOf('entries', 'layout')).toEqual({ name: 'Main' });
  expect(fieldsOf('revisions', 'rev')).toEqual({ title: 'Was on', sidebarType: 'menu', sidebar });
  expect(fieldsOf('revisions', 'rev_layout')).toEqual({ name: 'Main' });
});

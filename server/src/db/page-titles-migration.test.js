// server/src/db/page-titles-migration.test.js
// Migration 0017 takes out the banners that only repeated the title of a page.

import { expect, it } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const migrations = new URL('./migrations/', import.meta.url);

it('removes them from drafts and revisions, and keeps banners that add something', () => {
  const db = new Database(':memory:');
  const files = fs.readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort();
  const migrate = (list) =>
    list.forEach((f) => db.exec(fs.readFileSync(new URL(f, migrations), 'utf-8')));
  migrate(files.filter((f) => parseInt(f, 10) < 17));

  const addType = db.prepare('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)');
  addType.run('ct_page', 'page', 'page');
  for (const name of ['hero', 'text']) addType.run(`ct_${name}`, name, 'block');
  const addEntry = db.prepare(
    'INSERT INTO entries (id, content_type_id, entry_type, path, fields) VALUES (?, ?, ?, ?, ?)',
  );
  const addRevision = db.prepare('INSERT INTO revisions (id, entry_id, fields) VALUES (?, ?, ?)');
  const approve = db.prepare('UPDATE entries SET approved_revision_id = ? WHERE id = ?');

  const rowOf = (...ids) => ({ row: ids.map((blockId) => ({ blockId, span: 12 / ids.length })) });
  /** A page called "Title" that opens with this banner, both published. */
  function add(id, hero, { live = hero, path = `/${id}`, first = [`${id}-hero`] } = {}) {
    const page = JSON.stringify({ title: 'Title', body: [rowOf(...first), rowOf('text')] });
    addEntry.run(id, 'ct_page', 'page', path, page);
    addEntry.run(`${id}-hero`, 'ct_hero', 'block', null, JSON.stringify(hero));
    addRevision.run(`${id}-rev`, id, page);
    addRevision.run(`${id}-hero-rev`, `${id}-hero`, JSON.stringify(live));
    approve.run(`${id}-rev`, id);
    approve.run(`${id}-hero-rev`, `${id}-hero`);
  }
  const plain = { headline: { text: 'Title ', level: 'h1' }, image: '' };
  add('plain', plain);
  add('photo', { ...plain, image: 'med_1' });
  add('subhead', { ...plain, subhead: 'More' });
  add('button', { ...plain, buttonText: 'Go', buttonUrl: '/go' });
  add('other', { headline: { text: 'Welcome', level: 'h1' } });
  add('lower', { headline: { text: 'Title', level: 'h2' } });
  add('old', { headline: 'Title' });
  add('home', plain, { path: '/home' });
  add('beside', plain, { first: ['beside-hero', 'text'] });
  add('changed', plain, { live: { ...plain, image: 'med_1' } });
  addEntry.run('empty', 'ct_page', 'page', '/empty', JSON.stringify({ title: 'Title', body: [] }));

  migrate(files.filter((f) => parseInt(f, 10) === 17));
  const rows = (table, id) =>
    JSON.parse(db.prepare(`SELECT fields FROM ${table} WHERE id = ?`).get(id).fields).body.length;
  expect([rows('entries', 'plain'), rows('revisions', 'plain-rev')]).toEqual([1, 1]);
  for (const id of ['photo', 'subhead', 'button', 'other', 'lower', 'old', 'home', 'beside']) {
    expect([id, rows('entries', id), rows('revisions', `${id}-rev`)]).toEqual([id, 2, 2]);
  }
  // Visitors keep the photo until the page is published.
  expect([rows('entries', 'changed'), rows('revisions', 'changed-rev')]).toEqual([1, 2]);
  expect(rows('entries', 'empty')).toBe(0);
});

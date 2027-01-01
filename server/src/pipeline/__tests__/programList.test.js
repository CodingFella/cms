import { once } from 'node:events';
import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { initDatabase } from '../../db/index.js';
import { approveEntry, createEntry, getEntry, updateEntry } from '../../models/entries.js';
import { findLinkedPage, searchLinks } from '../../models/links.js';
import { createTerm } from '../../models/terms.js';
import { createApp } from '../../server.js';
import { loadAllTypes } from '../../types/loader.js';

let server;
let section;
let art;
const program = (title, offeredAs, fields) =>
  approveEntry(createEntry({ contentType: 'program', fields: { title, offeredAs, parent: section.id, ...fields } }));

beforeAll(async () => {
  initDatabase(':memory:');
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
  // One server, because a new one for each request can end up on a port in use.
  server = createApp({ site: { name: 'Test', baseUrl: 'https://example.edu' } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  section = approveEntry(createEntry({ contentType: 'page', fields: { title: 'Programs' } }));
  art = createTerm('departments', { name: 'Art' });
  program('Studio Art', 'both', { departments: [art.id], link: '/studio', summary: 'Leads to a B.A. degree. And more.' });
  program('Design', 'minor', { departments: [art.id], link: '/other' });
  program('Gerontology', 'minor');
  createEntry({ contentType: 'program', fields: { title: 'Draft', offeredAs: 'both', parent: section.id } });
});
afterAll(() => server.close());

let pages = 0;
async function show(fields) {
  const page = createEntry({ contentType: 'page', fields: { title: `Page ${++pages}` } });
  const block = createEntry({ contentType: 'program-list', fields, parentId: page.id });
  const body = [{ row: [{ blockId: block.id, span: 12 }] }];
  approveEntry(updateEntry(page.id, { fields: { ...page.fields, body } }));
  const { text } = await request(server).get(getEntry(page.id).live_path);
  return text.slice(text.indexOf('<main'), text.indexOf('</main>'));
}
const names = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gs)].map(([, name]) => name.replace(/<[^>]*>/g, '').trim());

it.each(['list', 'cards'])('shows what is published by name, each with its link (%s)', async (style) => {
  const html = await show({ style });
  expect(names(html)).toEqual(['Design', 'Gerontology', 'Studio Art']);
  expect(html).toMatch(/href="\/other">Design/);
  expect(html).toMatch(/href="\/studio">Studio Art/);
  expect(html).not.toMatch(/<a[^>]*>Gerontology/);
  expect(html).not.toContain('program-filters');
  // The department, for the two that have one
  expect(html.match(/<p[^>]*>Art<\/p>/g)).toHaveLength(2);
});

it('shows only majors or minors, or one department without repeating its name', async () => {
  expect(names(await show({ offeredAs: 'major' }))).toEqual(['Studio Art']);
  expect(names(await show({ offeredAs: 'minor' }))).toHaveLength(3);
  const html = await show({ departments: [art.id] });
  expect(names(html)).toEqual(['Design', 'Studio Art']);
  expect(html).not.toMatch(/<p[^>]*>Art<\/p>/);
});

it('shows the first sentence, or the whole description', async () => {
  const first = await show({ descriptions: 'first' });
  expect(first).toContain('Leads to a B.A. degree.');
  expect(first).not.toContain('And more.');
  expect(await show({ descriptions: 'full' })).toContain('And more.');
  expect(await show({})).not.toContain('Leads to');
});

it('has filters only for what differs between the programs', async () => {
  const all = await show({ filters: true });
  expect(all).toContain('data-value="major"');
  expect(all).toContain('<option value="interdisciplinary">');
  expect(all).toContain('data-options="major minor in:art"');
  const some = await show({ filters: true, offeredAs: 'major' });
  expect(some).not.toContain('data-value="major"');
  expect(some).not.toContain('<select');
});

it('leaves programs without a page: only pages can have others below them', async () => {
  const { text, status } = await request(server).get('/programs/design');
  expect([status, text]).toEqual([404, 'Page not found']);
  expect(searchLinks('Design')).toEqual([]);
  expect(findLinkedPage('/programs/design')).toBeNull();
  expect(searchLinks('Programs')).toHaveLength(1);
});

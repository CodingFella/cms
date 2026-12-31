// The blocks made for policies: definitions and the band above an index.

import { once } from 'node:events';
import path from 'path';
import { fileURLToPath } from 'url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { initDatabase } from '../../db/index.js';
import { approveEntry, createEntry, getEntry, updateEntry } from '../../models/entries.js';
import { createApp } from '../../server.js';
import { loadAllTypes } from '../../types/loader.js';

let server;
beforeAll(async () => {
  initDatabase(':memory:');
  const here = path.dirname(fileURLToPath(import.meta.url));
  await loadAllTypes(path.resolve(here, '../../../../content-types'));
  const app = createApp({ site: { name: 'Test', baseUrl: 'https://example.edu' } });
  // One server, because a new one for each request can end up on a port in use.
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
afterAll(() => server.close());

let pages = 0;
async function show(contentType, fields) {
  const page = createEntry({ contentType: 'page', fields: { title: `Page ${++pages}` } });
  const block = createEntry({ contentType, fields, parentId: page.id });
  const body = [{ row: [{ blockId: block.id, span: 12 }] }];
  approveEntry(updateEntry(page.id, { fields: { ...page.fields, body } }));
  return (await request(server).get(getEntry(page.id).live_path)).text;
}

it('shows terms as the headers of their rows', async () => {
  const html = await show('definitions', {
    termLabel: 'Word',
    definitionLabel: 'Meaning',
    items: [{ term: 'Fee', definition: '<p>Money</p>' }],
  });
  expect(html).toMatch(/<th[^>]*scope="col"[^>]*>Word<\/th>/);
  expect(html).toMatch(/<th[^>]*scope="row"[^>]*>Fee<\/th>/);
  expect(html).toContain('<p>Money</p>');
});

it('has the only h1 of its page, and leaves out what is empty', async () => {
  const heading = { text: 'Our Rules', level: 'h1' };
  const full = await show('intro-band', {
    heading,
    text: '<p>Intro</p>',
    searchUrl: '/search',
    searchLabel: 'Find a rule',
    items: [{ heading: { text: 'More', level: 'h2' }, body: '<p>Text</p>' }],
  });
  expect(full.match(/<h1/g)).toHaveLength(1);
  expect(full).toContain('Find a rule');
  expect(full).toContain('<details');
  const main = (html) => html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const bare = main(await show('intro-band', { heading }));
  expect(bare).not.toMatch(/<form|<details|<img/);
});

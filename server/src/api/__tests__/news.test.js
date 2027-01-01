// server/src/api/__tests__/news.test.js
// Adding stories of a made-up news site.

import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { once } from 'node:events';
import fs from 'node:fs';
import request from 'supertest';
import { initDatabase } from '../../db/index.js';
import { approveEntry, createEntry, getEntry, getEntryByPath } from '../../models/entries.js';
import { searchLinks } from '../../models/links.js';
import { syncNews } from '../../models/news.js';
import { queryRecords } from '../../models/records.js';
import { createSession } from '../../models/sessions.js';
import { createTerm } from '../../models/terms.js';
import { createUser } from '../../models/users.js';
import { createApp } from '../../server.js';
import { loadAllTypes } from '../../types/loader.js';

const SITE = 'https://news.example';
const TEST_DB = '../data/test-api-news.db';
const removeDb = () => ['', '-wal', '-shm'].forEach((end) => fs.rmSync(TEST_DB + end, { force: true }));
const post = (slug) => ({
  link: `${SITE}/${slug}/`,
  title: { rendered: `About ${slug}` },
  date: '2026-09-04T20:42:58',
  excerpt: { rendered: '<p>Short.</p>' },
});
const servers = [];
const cookies = {};
let department;
let news;

const start = async (config) => {
  const server = createApp({ site: { name: 'Test' }, ...config }).listen(0, '127.0.0.1');
  servers.push(server);
  await once(server, 'listening');
  return (role, method, path = '', body = undefined) =>
    request(server)[method](`/editor/news${path}`).set('Cookie', cookies[role]).send(body);
};
let send;

beforeAll(async () => {
  removeDb();
  initDatabase(TEST_DB);
  await loadAllTypes('../content-types');
  for (const role of ['contributor', 'viewer']) {
    const user = createUser({ email: `${role}@test.com`, password: 'password123', name: role, role });
    cookies[role] = `session=${createSession(user.id).id}`;
  }
  const page = createEntry({ contentType: 'page', fields: { title: 'English' } });
  news = createEntry({ contentType: 'page', fields: { title: 'News', parent: page.id } });
  [page, news].forEach(({ id }) => approveEntry(id));
  department = createTerm('departments', { name: 'English', pageId: page.id });
  send = await start({ newsSite: SITE });
});
afterEach(() => vi.unstubAllGlobals());
afterAll(() => {
  servers.forEach((server) => server.close());
  removeDb();
});

const answer = (...slugs) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => slugs.map(post), text: async () => '' })));

it('adds a story as a draft of the department that its section is in, and only once', async () => {
  answer('robots');
  const story = { url: `${SITE}/robots/`, parent: news.id };
  expect((await send('viewer', 'post', '', story)).status).toBe(403);
  const { status, body } = await send('contributor', 'post', '', story);
  expect(status).toBe(201);
  expect(body.data).toMatchObject({ path: '/english/news/about-robots', collection: 'story', status: 'pending' });
  expect(body.data.approved_revision_id).toBeFalsy();
  expect(body.data.fields).toMatchObject({
    title: 'About robots',
    publishDate: '2026-09-04',
    summary: 'Short.',
    externalUrl: story.url,
    departments: [department.id],
  });
  expect((await send('contributor', 'post', '', story)).status).toBe(409);

  answer('robots', 'bees');
  const found = (await send('viewer', 'get', '?search=about')).body.data;
  expect(found.map(({ entryId }) => entryId)).toEqual([body.data.id, null]);
  const at = async (url) => (await send('viewer', 'get', `?search=${encodeURIComponent(url)}`)).body.data;
  expect((await at(`${SITE}/bees/`)).map(({ title }) => title)).toEqual(['About bees']);
  expect(await at('https://other.example/bees/')).toEqual([]);
});

it('takes no other addresses, and no section that is not one', async () => {
  answer('bees');
  expect((await send('contributor', 'post', '', { url: 'https://other.example/bees/', parent: news.id })).status).toBe(409);
  expect((await send('contributor', 'post', '', { url: `${SITE}/bees/`, parent: 'nope' })).status).toBe(409);
  expect((await send('contributor', 'post', '', {})).status).toBe(400);
});

it('says so if the news site does not answer, or there is none', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500 })));
  expect((await send('viewer', 'get')).status).toBe(502);
  expect((await (await start({}))('viewer', 'get')).status).toBe(404);
});

it('follows the story there, live and in the draft, and lets nobody change that here', async () => {
  const url = `${SITE}/comets/`;
  const save = (id, fields) =>
    request(servers[0]).put(`/editor/entries/story/${id}`).set('Cookie', cookies.contributor).send({ fields });
  answer('comets');
  // An ordinary story, until its link leads to the news site.
  const { id, fields } = createEntry({ contentType: 'story', fields: { title: 'Mine', parent: news.id }, validate: false });
  const saved = (await save(id, { ...fields, externalUrl: url })).body.data;
  expect(saved.fields).toMatchObject({ title: 'About comets', summary: 'Short.', publishDate: '2026-09-04' });
  expect(saved.from_news).toBe(true);
  approveEntry(id);

  const edited = (await save(id, { ...saved.fields, title: 'Mine again', externalUrl: 'https://other.example/', byline: 'Ann' })).body.data;
  expect(edited.fields).toMatchObject({ title: 'About comets', externalUrl: url, byline: 'Ann' });

  const changed = { ...post('comets'), title: { rendered: 'New title' }, modified: '2026-10-01T00:00:00' };
  const html = '<div id="post_title_excerpt">\n Below the headline. </div>';
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [changed], text: async () => html })));
  const before = getEntry(id).updated_at;
  await syncNews(SITE);
  expect(getEntry(id)).toMatchObject({ fields: { title: 'New title', summary: 'Below the headline.', byline: 'Ann' }, updated_at: before });
  const [live] = queryRecords({ collection: 'story', section: news.id, live: true }).items;
  expect(live.fields.title).toBe('New title');
  expect(live.fields.byline).toBeFalsy();
  // It is only in lists, which lead to the news site.
  expect(getEntryByPath(getEntry(id).live_path)).toBeNull();
  expect(searchLinks('New title')).toEqual([]);
  await syncNews(SITE);
  expect(fetch).toHaveBeenCalledTimes(3); // the page isn't read again until it changes

  answer(); // gone there: it stays as it was
  await syncNews(SITE);
  expect(getEntry(id).fields.title).toBe('New title');

  // One with a text of its own stays an ordinary story.
  const text = createEntry({ contentType: 'rich-text-section', fields: { body: '<p>Hi</p>' }, parentId: id });
  const own = createEntry({
    contentType: 'story',
    fields: { title: 'Own', parent: news.id, externalUrl: `${SITE}/own/`, body: [{ row: [{ blockId: text.id, span: 12 }] }] },
    validate: false,
  });
  answer('own');
  await syncNews(SITE);
  expect((await save(own.id, own.fields)).body.data.fields.title).toBe('Own');
});

it('lets a contributor delete one that was never published, and nothing else', async () => {
  const remove = (id) => request(servers[0]).delete(`/editor/entries/story/${id}`).set('Cookie', cookies.contributor);
  const add = async (slug) => {
    answer(slug);
    return (await send('contributor', 'post', '', { url: `${SITE}/${slug}/`, parent: news.id })).body.data.id;
  };
  expect((await remove(await add('wrong'))).status).toBe(204);
  const again = await add('wrong'); // a deleted one doesn't keep it from being added
  approveEntry(again);
  expect((await remove(again)).status).toBe(403);
  const own = createEntry({ contentType: 'story', fields: { title: 'My draft', parent: news.id }, validate: false });
  expect((await remove(own.id)).status).toBe(403);
});

it('tells stories apart by where they are', async () => {
  const create = (title, externalUrl) =>
    createEntry({ contentType: 'story', fields: { title, parent: news.id, externalUrl }, validate: false });
  create('Source here', '');
  create('Source news', `${SITE}/source/`);
  create('Source other', `https://other.example/?from=${SITE}/`);
  const titles = async (source) => {
    const { body } = await request(servers[0])
      .get(`/editor/records/story?search=source&source=${source}`)
      .set('Cookie', cookies.viewer);
    return body.data.map(({ fields }) => fields.title);
  };
  expect(await titles('here')).toEqual(['Source here']);
  expect(await titles('news')).toEqual(['Source news']);
  expect(await titles('other')).toEqual(['Source other']);
  expect(await titles('')).toHaveLength(3);
});

// server/src/models/__tests__/records.test.js

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import request from 'supertest';
import { initDatabase } from '../../db/index.js';
import { renderPage } from '../../pipeline/page.js';
import { createApp } from '../../server.js';
import { today } from '../../today.js';
import { loadAllTypes } from '../../types/loader.js';
import { listDeleted, restoreEntry } from '../deleted.js';
import { approveEntry, createEntry, deleteEntry, getEntry, updateEntry } from '../entries.js';
import { queryRecords } from '../records.js';
import { createSession } from '../sessions.js';
import { createTerm, updateTerm } from '../terms.js';
import { childrenOf, listTree, pagesFrom, reorderTree } from '../tree.js';
import { createUser } from '../users.js';

const TEST_DB = '../data/test-records.db';
const removeDb = () =>
  ['', '-wal', '-shm'].forEach((end) => fs.rmSync(TEST_DB + end, { force: true }));
const site = { site: { name: 'Test', baseUrl: 'https://example.edu' } };
let app;

beforeAll(async () => {
  removeDb();
  initDatabase(TEST_DB);
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
  app = createApp(site);
});
afterAll(removeDb);
afterEach(() => vi.useRealTimers());

let n = 0;
const page = (title, parent) =>
  approveEntry(createEntry({ contentType: 'page', fields: { title, parent } }));
const make = (contentType, fields) => createEntry({ contentType, fields });
const story = (fields) => make('story', { title: `Story ${++n}`, ...fields });
const live = (entry) => approveEntry(entry);
const ids = (options) => queryRecords({ collection: 'story', live: true, ...options }).items.map((r) => r.id);
const setDay = (day) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${day}T20:00:00Z`));
};
const errorsOf = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.fieldErrors;
  }
  return null;
};

describe('today', () => {
  it('is the day at the site, not at the server', () => {
    const now = new Date('2026-06-01T03:00:00Z');
    expect(today(now, 'America/Los_Angeles')).toBe('2026-05-31');
    expect(today(now, 'Asia/Tokyo')).toBe('2026-06-01');
  });
});

describe('where records are', () => {
  it('have the URL of their section, but are not in the tree or its menu', () => {
    const news = page('News one');
    const one = live(story({ title: 'Hello', parent: news.id }));
    expect(one).toMatchObject({ collection: 'story', live_path: '/news-one/hello' });
    expect(listTree().map((e) => e.id)).not.toContain(one.id);
    expect(listTree().find((e) => e.id === news.id).records_below).toBe(1);
    expect(childrenOf(news.id, 'live')).toEqual([]);
    expect(childrenOf(news.id, 'preview')).toEqual([]);
    expect(() => reorderTree(news.id, [])).not.toThrow();
  });

  it('need a section, and can have nothing below them', () => {
    expect(errorsOf(() => story({})).parent).toBeTruthy();
    const draft = { contentType: 'story', fields: { title: 'No section' }, validate: false };
    expect(errorsOf(() => createEntry(draft)).parent).toBe('Choose a section');
    const one = story({ parent: page('News two').id });
    expect(errorsOf(() => make('page', { title: 'x', parent: one.id })).parent).toMatch("can't have pages");
    expect(errorsOf(() => updateEntry(one.id, { fields: { ...one.fields, parent: '' } })).parent).toBeTruthy();
  });

  it("can't share a URL with a page", () => {
    const news = page('News three');
    page('Same', news.id);
    expect(() => story({ title: 'Same', parent: news.id })).toThrow('UNIQUE');
  });

  it('move, are deleted and come back with their section', () => {
    const news = page('News four');
    const one = live(story({ title: 'One', parent: news.id }));
    live(updateEntry(news.id, { fields: news.fields, slug: 'moved' }));
    expect(getEntry(one.id).live_path).toBe('/moved/one');
    expect(pagesFrom(news.id)).toHaveLength(2);
    deleteEntry(news.id);
    expect(ids({ ids: [one.id] })).toEqual([]);
    expect(listDeleted()[0]).toMatchObject({ id: news.id, pages_below: 1 });
    restoreEntry(news.id);
    expect(ids({ ids: [one.id] })).toEqual([one.id]);
  });
});

describe('queryRecords', () => {
  it('keeps a story listed as it was published while an edit waits', () => {
    const news = page('Edits');
    const one = live(story({ title: 'Before', parent: news.id }));
    updateEntry(one.id, { fields: { ...one.fields, title: 'After' } });
    const find = (options) => queryRecords({ collection: 'story', below: news.id, ...options });
    expect(find({ live: true }).items[0].fields.title).toBe('Before');
    expect(find({}).items[0].fields.title).toBe('After');
    expect(find({ status: 'modified' }).total).toBe(1);
    expect(find({ status: 'published' }).total).toBe(0);
    expect(find({ search: 'aft' }).total).toBe(1);
  });

  it('goes by the first and last day', () => {
    const news = page('Dates');
    const one = live(story({ title: 'Dated', parent: news.id, publishDate: '2026-05-10', endDate: '2026-05-12' }));
    const listed = () => ids({ ids: [one.id] }).length === 1;
    setDay('2026-05-09');
    expect(listed()).toBe(false);
    setDay('2026-05-10');
    expect(listed()).toBe(true);
    setDay('2026-05-12');
    expect(listed()).toBe(true);
    setDay('2026-05-13');
    expect(listed()).toBe(false);
  });

  it('finds any or all of the terms, and those below them', () => {
    const news = page('Terms');
    const ethics = createTerm('topics', { name: 'Ethics' });
    const ai = createTerm('topics', { name: 'AI ethics', parentId: ethics.id });
    const law = createTerm('topics', { name: 'Law' });
    const add = (topics, publishDate) => live(story({ parent: news.id, topics, publishDate })).id;
    const a = add([ai.id], '2026-01-03');
    const b = add([law.id], '2026-01-02');
    const c = add([ai.id, law.id], '2026-01-01');
    const find = (...terms) => ids({ below: news.id, terms });
    expect(find()).toEqual([a, b, c]);
    expect(find([ethics.id])).toEqual([a, c]);
    expect(find([ethics.id, law.id])).toEqual([a, b, c]);
    expect(find([ethics.id], [law.id])).toEqual([c]);
    expect(ids({ below: news.id, limit: 1, offset: 1 })).toEqual([b]);
    expect(ids({ ids: [c, a] })).toEqual([c, a]);
    expect(ids({ below: news.id, except: a })).toEqual([b, c]);
  });

  it('tells sections with similar URLs apart, and finds what is deeper', () => {
    const law = page('Law');
    const below = page('Blog', law.id);
    const other = page('Law school');
    const one = live(story({ parent: below.id }));
    live(story({ parent: other.id }));
    expect(ids({ below: law.id })).toEqual([one.id]);
  });

  it('sorts people by last name', () => {
    const team = page('Team');
    for (const [title, sortName] of [['Jo Zed'], ['Ana de la Cruz', 'de la Cruz, Ana'], ['Bo Abel']]) {
      live(make('person', { title, sortName, parent: team.id }));
    }
    const { items } = queryRecords({ collection: 'person', live: true, sort: 'name' });
    expect(items.map((p) => p.fields.title)).toEqual(['Bo Abel', 'Ana de la Cruz', 'Jo Zed']);
  });
});

describe('the pages of records', () => {
  it('are not there before the publish date', async () => {
    const news = page('Soon');
    live(story({ title: 'Later', parent: news.id, publishDate: '2026-05-10' }));
    setDay('2026-05-09');
    expect((await request(app).get('/soon/later')).status).toBe(404);
    expect((await request(app).get('/api/pages/soon/later')).status).toBe(404);
    setDay('2026-05-10');
    expect((await request(app).get('/soon/later')).status).toBe(200);
  });

  it('show a story with its authors, topics and breadcrumbs', async () => {
    const news = page('Blog');
    const author = live(make('person', { title: 'Ana Silva', parent: news.id }));
    const hidden = make('person', { title: 'Not Published', parent: news.id });
    const linked = createTerm('topics', { name: 'Robots' });
    updateTerm(linked.id, { pageId: news.id });
    const text = createEntry({ contentType: 'rich-text-section', fields: { body: '<p>Body text</p>' } });
    const one = live(
      story({
        title: 'A <b> title',
        parent: news.id,
        summary: 'Short',
        publishDate: '2026-05-10',
        authors: [{ person: author.id }, { person: hidden.id }],
        byline: 'Bo',
        topics: [linked.id, createTerm('topics', { name: 'No page' }).id],
        hideFromSearch: true,
        body: [{ row: [{ blockId: text.id, span: 12 }] }],
      }),
    );
    approveEntry(text.id);
    const { text: html } = await request(app).get(one.live_path);
    expect(html).toContain('<h1 class="page-title">A &lt;b&gt; title</h1><nav class="breadcrumbs"');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('By </span><a href="/blog/ana-silva">Ana Silva</a> and Bo');
    expect(html).not.toContain('Not Published');
    expect(html).toContain('<time datetime="2026-05-10">May 10, 2026</time>');
    expect(html).toContain('<a href="/blog">Robots</a>');
    expect(html).not.toContain('No page');
    expect(html).toContain('Body text');
    expect(html).toContain('aria-label="Breadcrumb"');
  });

  it('keep private fields from visitors', async () => {
    const team = page('Private');
    live(make('person', { title: 'Cy', parent: team.id, phonebookId: '123456' }));
    const { body } = await request(app).get('/api/pages/private/cy');
    expect(body.data.fields.title).toBe('Cy');
    expect(body.data.fields.phonebookId).toBeUndefined();
    expect((await request(app).get('/private/cy')).text).not.toContain('123456');
  });

  it('describe themselves in the head of the layout, as pages do', () => {
    const layout = live(createEntry({ contentType: 'layout', fields: { name: 'L', isDefault: true, composition: [] } }));
    const one = story({ parent: page('Head').id, summary: 'What it is "about"', hideFromSearch: true });
    const html = renderPage(one, site, 'preview');
    expect(html).toContain('<meta name="description" content="What it is &quot;about&quot;">');
    expect(html).toContain('content="noindex"');
    const plain = createEntry({ contentType: 'page', fields: { title: 'Plain', summary: 'About it' } });
    expect(renderPage(plain, site, 'preview')).toContain('<meta name="description" content="About it">');
    deleteEntry(layout.id);
  });
});

describe('list blocks', () => {
  const put = (owner, contentType, fields) => {
    const block = createEntry({ contentType, fields, parentId: owner.id });
    const { fields: saved } = getEntry(owner.id);
    updateEntry(owner.id, {
      fields: { ...saved, body: [...(saved.body || []), { row: [{ blockId: block.id, span: 12 }] }] },
    });
    approveEntry(owner.id);
    return block;
  };
  const load = async (url) => (await request(app).get(url)).text;

  it('show the newest stories, and the others on more pages', async () => {
    const blog = page('Listed');
    for (const day of [1, 2, 3, 4, 5]) {
      live(story({ title: `Day ${day}`, parent: blog.id, publishDate: `2026-01-0${day}`, externalUrl: day === 5 ? 'https://other.example/x' : '' }));
    }
    const heading = { text: 'All news', level: 'h2' };
    const list = put(blog, 'story-list', { heading, section: blog.id, count: 2, paging: true });
    const first = await load('/listed');
    expect(first).toMatch(/<h3 class="record-name[^>]*><a [^>]*href="https:\/\/other.example\/x">Day 5<\/a><\/h3>/);
    expect(first).toContain('Day 4');
    expect(first).not.toContain('Day 3');
    expect(first).toContain('Page 1 of 3');
    expect(first).not.toContain('Previous');
    const next = `/listed?list=${list.id}&page=`;
    expect(first).toContain(`href="?list&#x3D;${list.id}&amp;page&#x3D;2#list-${list.id}"`);
    expect(await load(`${next}2`)).toMatch(/Day 3[\s\S]*Day 2[\s\S]*Page 2 of 3/);
    expect(await load(`${next}99`)).toContain('Page 3 of 3');
    expect(await load(`${next}-1`)).toContain('Page 1 of 3');
    expect(await load('/listed?list=other&page=2')).toContain('Page 1 of 3');
  });

  it('need one term of each kind, or all of them', async () => {
    const team = page('Staff list');
    const [cs, math] = ['CS', 'Math'].map((name) => createTerm('departments', { name }));
    const [faculty, staff] = ['Faculty', 'Staff'].map((name) => createTerm('groups', { name }));
    const add = (title, departments, groups) =>
      live(make('person', { title, parent: team.id, departments: departments.map((d) => d.id), groups: [groups.id] }));
    add('Cs Faculty', [cs], faculty);
    add('Math Faculty', [math], faculty);
    add('Both Faculty', [cs, math], faculty);
    add('Cs Staff', [cs], staff);
    const departments = [cs.id, math.id];
    const block = put(team, 'people-list', { departments, groups: [faculty.id] });
    const names = async () => [...(await load('/staff-list')).matchAll(/class="record-name"><a[^>]*>([^<]*)/g)].map((m) => m[1]);
    expect(await names()).toEqual(['Both Faculty', 'Cs Faculty', 'Math Faculty']);
    updateEntry(block.id, { fields: { departments, groups: [faculty.id], match: 'all' } });
    approveEntry(team.id);
    expect(await names()).toEqual(['Both Faculty']);
  });
});

describe('the editor API', () => {
  let cookie;
  beforeAll(() => {
    const user = createUser({ email: 'r@test.com', password: 'password123', name: 'R', role: 'viewer' });
    cookie = `session=${createSession(user.id).id}`;
  });
  const load = (url) => request(app).get(`/editor${url}`).set('Cookie', cookie);

  it('lists records without their text, and knows which are scheduled', async () => {
    const news = page('Api news');
    const one = live(story({ title: 'Api one', parent: news.id, publishDate: '2999-01-01', summary: 'Long' }));
    const { body } = await load(`/records/story?below=${news.id}&search=API`);
    expect(body.total).toBe(1);
    expect(body.data[0]).toMatchObject({ id: one.id, section: 'Api news', scheduled_for: '2999-01-01' });
    expect(body.data[0].fields.summary).toBeUndefined();
    expect((await load('/records/page')).status).toBe(404);
  });

  it('offers entries by part of their title, or by id', async () => {
    const one = page('Findable place');
    expect((await load('/options/page?search=findABLE')).body.data).toEqual([
      { id: one.id, label: 'Findable place', path: '/findable-place' },
    ]);
    expect((await load(`/options/page?id=${one.id}&id=gone`)).body.data).toHaveLength(1);
  });
});

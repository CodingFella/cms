// Lists of stories with numbered pages. All names are made up.

import { afterEach, expect, it, vi } from 'vitest';
import { addFeed, feedLinks, storiesElsewhere, withArchive } from '../storyFeeds.js';

const page = (...ids) => ids.map((id) => `loadJSON("/media/scuedu/json-assets/stories-${id}-public.json");`).join('');
const item = (href) => ({
  out: `<li class="media"><a href="${href}"><img src="/p.jpg" alt="A robot"></a><div class="h4"><a href="${href}">Story &amp; ${href}</a></div><p>Short.</p></li>`,
});
const own = (n) => `/art/news/stories/s${n}.html`;
const linkTo = (url) => url.replace('https://www.scu.edu', '').replace('.html', '');
const cards = (...urls) => ['cards', { items: urls.map((url) => ({ url })) }];
const feed = (id, rowspp, hrefs) => addFeed(id, { rowspp, stories: hrefs.map(item) });
afterEach(() => vi.unstubAllGlobals());

const urls = [1, 2, 3, 4, 5, 6].map(own);
const first = cards(...urls.slice(0, 5).map((url) => linkTo(url)));
const text = ['rich-text-section', { body: '<p>Hi</p>' }];

it('makes one list of an archive, by department if it has one', () => {
  feed('1-1', 5, urls);
  const html = page('1-1');
  const { blocks, archive } = withArchive([text, first], '/art/news', html, { linkTo, department: 'term' });
  expect(blocks).toEqual([
    text,
    ['story-list', { departments: ['term'], style: 'beside', columns: '1', count: 5, paging: true }],
  ]);
  expect(archive.folder).toBe('/art/news/stories');
  expect(archive.items[5]).toEqual({
    url: `https://www.scu.edu${own(6)}`,
    title: `Story & ${own(6)}`,
    summary: 'Short.',
    photo: { url: 'https://www.scu.edu/p.jpg', alt: 'A robot' },
    tags: [],
  });
  expect(withArchive([first], '/art/news', html, { linkTo }).blocks[0][1].section).toBe('self');
  expect(feedLinks(html)).toContain(`https://www.scu.edu${own(6)}`);
});

it('leaves teasers, lists of other sections and pages with two lists alone', () => {
  feed('1-1', 5, urls);
  feed('2-1', 2, urls);
  const same = (at, html) => expect(withArchive([first], at, html, { linkTo })).toEqual({ blocks: [first], archive: null });
  same('/art/news', page('2-1'));
  same('/music', page('1-1'));
  same('/art/news', page('1-1', '2-1'));
  same('/art/news', page('9-9')); // could not be loaded
});

it('makes a list by tag of stories from anywhere, if it knows the tag that they share', () => {
  const tagged = (name) => ({ rowspp: 5, stories: urls.map((url, i) => ({ ...item(url), tags: [`home ${i}`, name] })) });
  const tagId = (name) => `tag ${name}`;
  addFeed('3-1', tagged('faculty story'));
  const { blocks, archive } = withArchive([first], '/music', page('3-1'), { linkTo, department: 'term', tagId });
  expect(blocks).toEqual([['story-list', { tags: ['tag Faculty News'], style: 'beside', columns: '1', count: 5, paging: true }]]);
  expect(archive).toMatchObject({ folder: '/cas/news-events/stories', tag: { id: 'tag Faculty News', name: 'Faculty News' } });
  addFeed('3-2', tagged('other story'));
  expect(withArchive([first], '/music', page('3-2'), { linkTo, tagId }).archive).toBe(null);
});

it('finds where a story is now, and gives one without a date that of the one before', async () => {
  const post = { link: 'https://news.scu.edu/robots/', title: { rendered: 'Robots' }, date: '2026-03-02T00:00:00', excerpt: { rendered: 'x' } };
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    if (url.includes('wp-json')) return { ok: true, json: async () => [post] };
    return url.includes('robots') ? { ok: true, url: post.link, text: async () => '' } : { ok: false };
  }));
  const items = ['/here', 'https://www.scu.edu/old/robots.html', 'https://gone.example/'].map((url) => ({ url, title: url, summary: '' }));
  const found = await storiesElsewhere(items, ({ url }) => (url === '/here' ? '2026-04-01' : null));
  expect(found.map(({ url, date }) => [url, date])).toEqual([
    [post.link, '2026-03-02'],
    ['https://gone.example/', '2026-03-02'],
  ]);
});

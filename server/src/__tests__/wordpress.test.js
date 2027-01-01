// Reads what WordPress sends. The site is made up.

import { afterEach, expect, it, vi } from 'vitest';
import { findStories, storyAt, summaryFrom } from '../wordpress.js';

const SITE = 'https://news.example';
const POST = {
  link: `${SITE}/new-robot/`,
  title: { rendered: 'Ann&#8217;s &amp; Bo&#8217;s robot' },
  date: '2026-09-04T20:42:58',
  excerpt: { rendered: '<p>It walks.</p>\n' },
  _embedded: {
    'wp:featuredmedia': [
      { source_url: `${SITE}/robot.jpg`, alt_text: 'A robot', media_details: { sizes: { thumbnail: { source_url: `${SITE}/robot-150.jpg` } } } },
    ],
  },
};
const answer = (posts) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => posts })));
afterEach(() => vi.unstubAllGlobals());

it('reads a story with its photo', async () => {
  answer([POST, { ...POST, _embedded: undefined }]);
  const [story, without] = await findStories(SITE, { search: ' robot & co ' });
  expect(story).toEqual({
    url: `${SITE}/new-robot/`,
    title: 'Ann’s & Bo’s robot',
    date: '2026-09-04',
    modified: '',
    summary: 'It walks.',
    photo: { url: `${SITE}/robot.jpg`, alt: 'A robot' },
    thumbnail: `${SITE}/robot-150.jpg`,
  });
  expect(without).toMatchObject({ photo: null, thumbnail: null });
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('search')).toBe('robot & co');
});

it('only looks up addresses of that site', async () => {
  answer([POST]);
  expect((await storyAt(SITE, `${SITE}/new-robot/?x=1`)).url).toBe(POST.link);
  expect(new URL(fetch.mock.calls[0][0]).searchParams.get('slug')).toBe('new-robot');
  expect((await storyAt(SITE, `${SITE}/new--robot/`)).url).toBe(POST.link);
  for (const url of ['https://other.example/new-robot/', `${SITE}/`, 'no address']) {
    expect(await storyAt(SITE, url)).toBeNull();
  }
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('keeps whole sentences of an excerpt that was cut off', () => {
  expect(summaryFrom('<p>Ann Lee, S.J. builds robots. They can [&hellip;]</p>')).toBe('Ann Lee, S.J. builds robots.');
  expect(summaryFrom('<p>Robots that can walk, and [&hellip;]</p>')).toBe('Robots that can walk...');
  expect(summaryFrom('<p>Ann sings. “I love it. I do. Every [&hellip;]</p>')).toBe('Ann sings.');
  expect(summaryFrom(undefined)).toBe('');
  expect(summaryFrom(`<p>${'word '.repeat(200)}</p>`).length).toBeLessThanOrEqual(300);
});

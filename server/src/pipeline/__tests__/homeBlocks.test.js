// server/src/pipeline/__tests__/homeBlocks.test.js
// The large blocks of a home page: what their drivers and templates do with content.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';
import { beforeAll, expect, it, vi } from 'vitest';

vi.mock('../../models/media.js', async (original) => ({
  ...(await original()),
  getMedia: (id) => (id ? { src: `/uploads/${id}.webp`, width: 800, height: 600, alt: `Alt of ${id}` } : null),
}));

const { registerHelpers } = await import('../helpers.js');
const { registerPartials } = await import('../partials.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const HEADING = { text: 'Life in sunny Silicon Valley', level: 'h2' };
const context = { meta: { id: 'ent_1' }, siteConfig: { videoPlayer: 'https://example.com/skin/' } };

async function render(type, fields) {
  const { default: driver } = await import(path.join(ROOT, 'content-types', type, 'driver.js'));
  const template = fs.readFileSync(path.join(ROOT, 'content-types', type, 'template.hbs'), 'utf-8');
  return Handlebars.compile(template)(driver(fields, context));
}

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

it('puts a part of a heading in italics, and escapes all of it', async () => {
  const html = await render('next-steps', { heading: { text: 'Start <b> & go', level: 'h2' }, italic: 'Start' });
  expect(html).toContain('<i>Start</i> &lt;b&gt; &amp; go</h2>');
  expect(await render('next-steps', { heading: HEADING, italic: 'Winter' })).toContain('>Life in sunny Silicon Valley</h2>');
});

it('marks a second part, and prints the units of numbers smaller', async () => {
  const item = (number) => ({ number, label: 'Label' });
  const html = await render('stat-stairs', {
    heading: HEADING, italic: 'Life in sunny', mark: 'Silicon Valley', items: [item('Top 10'), item('19th'), item('88%'), { number: '5' }],
  });
  expect(html).toContain('<i>Life in sunny</i> <span class="mark">Silicon Valley</span>');
  expect(html).toMatch(/data-word>19<span>th<\/span>/);
  expect(html).toMatch(/>88<span>%<\/span>/);
  expect(html).toContain('>Top 10</p>');
  expect(html.match(/stat-step"/g)).toHaveLength(3); // not the one without a label
});

it('only plays files that are videos', async () => {
  const fields = { headline: { text: 'Hello', level: 'h1' }, image: 'a', videoLabel: 'Watch' };
  const html = await render('theater-hero', { ...fields, videoUrl: 'https://stream.mux.com/x.m3u8', videoTitle: 'Review' });
  expect(html).toContain('data-url="https://stream.mux.com/x.m3u8"');
  expect(html).toContain('Play video: Review');
  for (const videoUrl of [undefined, 'https://youtu.be/x', 'javascript:x.mp4', 'http://example.com/x.mp4']) {
    expect(await render('theater-hero', { ...fields, videoUrl })).not.toMatch(/<button|theater-stage/);
  }
});

it('takes the stories only from the front page of a secure site', async () => {
  const html = await render('news-feed', { heading: HEADING, words: 'one, two,, three', siteUrl: 'https://news.scu.edu/x' });
  expect(html).toContain('data-site="https://news.scu.edu"');
  expect(html.match(/<li><span>/g)).toHaveLength(3);
  expect(html).toContain('<span class="sr-only">three</span></h2>');
  expect(await render('news-feed', { heading: HEADING, siteUrl: 'javascript:alert(1)' })).not.toContain('data-site');
});

it('puts only numbers into style attributes', async () => {
  const html = await render('collage', { heading: HEADING, items: [{ image: 'a', left: '1;color:red', top: 5, width: 40 }] });
  expect(html).toContain('style="--i: 1; --x: 20; --y: 5; --w: 40; --turn: 0deg"');
});

it('repeats the mosaic after 17 photos, and asks LiveWhale for HTML', async () => {
  const { default: driver } = await import(path.join(ROOT, 'content-types/events-photos/driver.js'));
  const entry = { eventsUrl: 'https://events.scu.edu/live/widget/826?x=1', items: Array(18).fill({ image: 'a' }) };
  const { items, widget } = driver(entry, context);
  expect(widget).toBe('https://events.scu.edu/live/widget/826?format=html');
  expect(items[0].style).toContain('--area: 1 / 1 / span 2 / span 3;');
  expect(items[17].style).toContain('--area: 1 / 11 / span 2 / span 3;');
  // The pattern fills its four rows of ten columns exactly
  const cells = items.slice(0, 17).flatMap(({ style }) => {
    const [row, column, rows, columns] = style.match(/\d+/g).map(Number);
    return Array.from({ length: rows * columns }, (_, i) => `${row + Math.floor(i / columns)}/${column + (i % columns)}`);
  });
  expect(new Set(cells).size).toBe(40);
  expect(cells).toHaveLength(40);
});

it('leaves out articles without a link, and unknown colors', async () => {
  const article = { title: 'Title', url: 'https://example.com', name: 'Ann', image: 'a' };
  const html = await render('perspectives', { heading: HEADING, items: [{ ...article, color: 'x"y' }, { ...article, url: '' }] });
  expect(html.match(/class="perspective"/g)).toHaveLength(1);
  expect(html).toContain('data-color="orange"');
  expect(await render('perspectives', { heading: HEADING })).toBe('');
});

it('sorts stories into tabs', async () => {
  const story = (tab, more) => ({ heading: 'Story', tab, image: 'a', text: '<p>Hi</p>', ...more });
  const html = await render('story-tabs', {
    heading: HEADING, items: [story('Learn as one', { tabItalic: 'Learn as', name: 'Ann' }), story('Lead'), story('Learn as one')],
  });
  expect(html.match(/role="tab"/g)).toHaveLength(2);
  expect(html).toContain('<i>Learn as</i> <b>one</b>');
  expect(html.match(/<blockquote/g)).toHaveLength(1);
  for (const id of html.match(/aria-controls="([^"]+)"/g)) expect(html).toContain(` id="${id.slice(15)}`);
});

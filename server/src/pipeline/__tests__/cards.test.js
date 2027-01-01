// The Cards block's styles and columns, as rendered.

import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';
import driver from '../../../../content-types/cards/driver.js';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/cards/template.hbs', import.meta.url), 'utf8'),
);
const items = [{ heading: { text: 'A', level: 'h2' }, url: '/a', text: '<p>Text</p>' }];
const render = (entry) => template(driver({ items, ...entry }));

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

it('puts cards in boxes, three in a row, without the settings', () => {
  const html = render({});
  expect(html).toMatch(/<ul class="item-grid cards page-gutter"[^>]* data-look="boxed" data-columns="3"/);
  expect(html).toContain('<li class="card overflow-hidden">');
  expect(html).toContain('<h2 class="item-title');
  expect(html).toContain('<p>Text</p>');
});

it('leaves out the box of framed cards', () => {
  const html = render({ columns: '1', style: 'framed' });
  expect(html).toContain('data-look="framed" data-columns="1" data-photo="wide"');
  expect(html).not.toMatch(/class="card\b/);
  expect(html).toContain('<p>Text</p>');
});

it('puts photos beside the text, in the size that was picked', () => {
  expect(render({ style: 'beside' })).toContain('data-look="beside" data-columns="3" data-photo="wide" data-photo-size="small"');
  expect(render({ style: 'beside', photoSize: 'large' })).toContain('data-photo-size="large"');
});

it('keeps photos of faces square', () => {
  expect(render({ photoShape: 'square' })).toContain('data-photo="square"');
});

it('shows only the heading of a tile, as the name of its link', () => {
  const html = render({ style: 'tile' });
  expect(html).toContain('bg-brand');
  expect(html).not.toContain('<p>Text</p>');
  expect(html.match(/<a [^>]*>([\s\S]*)<\/a>/)[1].replace(/<[^>]*>/g, '').trim()).toBe('A');
});

it('gives a card one link: its button, or else its heading', () => {
  const [item] = items;
  const html = render({ items: [{ ...item, buttonLabel: 'Open A', buttonStyle: 'secondary' }] });
  expect(html.match(/<a /g)).toHaveLength(1);
  expect(html).toMatch(/<a class="btn btn-secondary[^>]* href="\/a">Open A<\/a>/);
  expect(render({})).toMatch(/<h2[^>]*><a [^>]*href="\/a">A<\/a><\/h2>/);
});

it('has no button without a link, and none on tiles', () => {
  const [{ url, ...item }] = items;
  expect(render({ items: [{ ...item, buttonLabel: 'Open A' }] })).not.toContain('Open A');
  const tile = render({ style: 'tile', items: [{ ...item, url, buttonLabel: 'Open A' }] });
  expect(tile).not.toContain('Open A');
  expect(tile).toMatch(/<a [^>]*href="\/a"/);
});

it('has no empty heading on a card with only a button', () => {
  const html = render({ items: [{ url: '/a', buttonLabel: 'Open A' }] });
  expect(html).toContain('>Open A</a>');
  expect(html).not.toContain('<h2');
});

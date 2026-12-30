// The Cards block's styles and columns, as rendered.

import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import driver from '../../../../content-types/cards/driver.js';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/cards/template.hbs', import.meta.url), 'utf8'),
);
const items = [{ heading: { text: 'A', level: 'h2' }, url: '/a', text: '<p>Text</p>' }];
const render = (entry) => template(driver({ items, ...entry }));

beforeAll(() => registerHelpers());

it('puts cards in boxes, three in a row, without the settings', () => {
  const html = render({});
  expect(html).toContain('data-columns="3" data-style="boxed"');
  expect(html).toContain('class="card overflow-hidden"');
});

it('leaves out the box of plain cards', () => {
  const html = render({ columns: '1', style: 'plain' });
  expect(html).toContain('data-columns="1" data-style="plain"');
  expect(html).not.toMatch(/class="card\b|p-5/);
  expect(html).toContain('<p>Text</p>');
});

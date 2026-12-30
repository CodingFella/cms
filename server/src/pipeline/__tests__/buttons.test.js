// The Buttons block's styles and columns, as rendered.

import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/buttons/template.hbs', import.meta.url), 'utf8'),
);

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

it('gives each button its own style', () => {
  const html = template({
    columns: '3',
    items: [
      { label: 'A', url: '/a', style: 'primary' },
      { label: 'B', url: '/b', style: 'tertiary' },
    ],
  });
  expect(html).toContain('data-columns="3"');
  expect(html).toMatch(/<a class="btn btn-primary" href="\/a">A<\/a>/);
  expect(html).toMatch(/<a class="btn btn-tertiary" href="\/b">B<\/a>/);
});

it('falls back to two outlined columns for blocks without the settings', () => {
  const html = template({ items: [{ label: 'A', url: '/a' }] });
  expect(html).toContain('data-columns="2"');
  expect(html).toMatch(/<a class="btn btn-secondary" href="\/a">A<\/a>/);
});

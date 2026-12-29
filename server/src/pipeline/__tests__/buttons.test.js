// The Buttons block's styles and columns, as rendered.

import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/buttons/template.hbs', import.meta.url), 'utf8'),
);

it('gives each button its own style', () => {
  const html = template({
    columns: '3',
    items: [
      { label: 'A', url: '/a', style: 'primary' },
      { label: 'B', url: '/b', style: 'tertiary' },
    ],
  });
  expect(html).toContain('class="buttons has-3"');
  expect(html).toContain('<a class="is-primary" href="/a">A</a>');
  expect(html).toContain('<a class="is-tertiary" href="/b">B</a>');
});

it('falls back to two outlined columns for blocks without the settings', () => {
  const html = template({ items: [{ label: 'A', url: '/a' }] });
  expect(html).toContain('class="buttons has-2"');
  expect(html).toContain('<a class="is-secondary" href="/a">A</a>');
});

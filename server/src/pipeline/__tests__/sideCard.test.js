// The Text Box block, as rendered.

import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';
import driver from '../../../../content-types/side-card/driver.js';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/side-card/template.hbs', import.meta.url), 'utf8'),
);
const render = (entry) => template(driver(entry));

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

it('shows a button, with or without text', () => {
  const button = { url: '/a', buttonLabel: 'Open A' };
  expect(render(button)).toMatch(/<a class="btn btn-primary[^>]* href="\/a">Open A<\/a>/);
  expect(render(button)).not.toContain('rich-text');
  expect(render({ ...button, body: '<p>Text</p>' })).toContain('<p>Text</p>');
});

it('leaves out half a button, and prints nothing without any content', () => {
  expect(render({ body: '<p>Text</p>', buttonLabel: 'Open A' })).not.toContain('Open A');
  expect(render({ buttonLabel: 'Open A' }).trim()).toBe('');
});

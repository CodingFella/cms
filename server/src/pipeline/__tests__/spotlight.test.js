// The Spotlight block: it has one link, the button or else the heading.

import { expect, it } from 'vitest';
import Handlebars from 'handlebars';
import driver from '../../../../content-types/spotlight/driver.js';
import { registerHelpers } from '../helpers.js';

it('links the button if it has a text, and else the heading', () => {
  expect(driver({ url: '/a', buttonLabel: 'About Ann' })).toMatchObject({ hasButton: true, headingUrl: null });
  expect(driver({ url: '/a' })).toMatchObject({ hasButton: false, headingUrl: '/a' });
  expect(driver({ buttonLabel: 'About Ann' }).hasButton).toBe(false);
});

it('can link a heading', () => {
  registerHelpers();
  const render = Handlebars.compile('{{{renderHeading heading url=url}}}');
  const heading = { text: 'A & B', level: 'h3' };
  expect(render({ heading, url: '/a?b=1&c=2' })).toBe('<h3><a href="/a?b&#x3D;1&amp;c&#x3D;2">A &amp; B</a></h3>');
  expect(render({ heading })).toBe('<h3>A &amp; B</h3>');
});

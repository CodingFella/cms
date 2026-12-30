// The Slideshow block, as rendered: its script finds the buttons by these classes.

import { beforeAll, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';
import driver from '../../../../content-types/carousel/driver.js';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/carousel/template.hbs', import.meta.url), 'utf8'),
);
const render = (...items) => template(driver({ items }));

beforeAll(() => {
  Handlebars.registerHelper('renderImage', (id) => new Handlebars.SafeString(`<img src="${id}">`));
});

it('has a button for each slide, which says how many there are', () => {
  const html = render({ image: 'a', caption: '<p>One</p>' }, { image: 'b' });
  expect(html.match(/<li/g)).toHaveLength(2);
  expect(html).toContain('Slide 1 of 2');
  expect(html).toContain('Slide 2 of 2');
  expect(html.match(/aria-current/g)).toHaveLength(1);
});

it('hides the buttons until the script runs', () => {
  expect(render({ image: 'a' }, { image: 'b' })).toContain('<div class="carousel-controls" hidden>');
});

it('has no buttons for one slide, and nothing without a photo', () => {
  expect(render({ image: 'a' }, { caption: '<p>No photo</p>' })).not.toContain('<button');
  expect(render({ caption: '<p>No photo</p>' }).trim()).toBe('');
});

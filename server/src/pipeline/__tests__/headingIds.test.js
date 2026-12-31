// Links to the headings of a page.

import { expect, it } from 'vitest';
import { addHeadingIds, headingSlug } from '../headingIds.js';

it('makes ids from the text of headings', () => {
  expect(headingSlug('1. Who <em>can</em> apply&#x3F; Café')).toBe('1-who-can-apply-cafe');
});

it('gives each heading its own id, after its other attributes', () => {
  expect(addHeadingIds('<h1>Top</h1><h2 class="a">Same</h2><h3>Same</h3>')).toBe(
    '<h1>Top</h1><h2 class="a" id="same">Same</h2><h3 id="same-2">Same</h3>',
  );
});

it('leaves alone ids that are there, headings that are links, and those without letters', () => {
  const html = '<h2 id="x">X</h2><h3><a href="/a">A</a></h3><h2>...</h2>';
  expect(addHeadingIds(html)).toBe(html);
  expect(addHeadingIds('<div id="fees"></div><h2>Fees</h2>')).toContain('<h2 id="fees-2">');
});

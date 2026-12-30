// The width of a Rich Text Section.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/rich-text-section/driver.js';

const classes = (fields) => driver(fields).layoutClass.split(' ');

it('lets a list with columns be wider than the text around it', () => {
  const body = '<p>Text</p><ul class="list-none list-columns-2" role="list"><li><p>A</p></li></ul>';
  expect(classes({ body })).toContain('max-w-275');
  expect(classes({ body, maxWidth: 'full' })).toEqual(['max-w-full']);
  expect(classes({ body: '<ul><li><p>A</p></li></ul>' })).toEqual(['max-w-180']);
  expect(classes({})).toEqual(['max-w-180']);
});

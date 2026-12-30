// The width of a Rich Text Section.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/rich-text-section/driver.js';

it('limits the width of centered text only', () => {
  expect(driver({}).layoutClass).toBe('');
  expect(driver({ align: 'left' }).layoutClass).toBe('');
  expect(driver({ align: 'center' }).layoutClass).toContain('*:max-w-225');
});

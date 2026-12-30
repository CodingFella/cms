// The Big Numbers block.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/stats/driver.js';

it('leaves out numbers without a label, and labels without a number', () => {
  const full = { number: '1/3', label: 'of students' };
  expect(driver({ items: [full, { number: '5' }, { label: 'people' }] }).items).toEqual([full]);
  expect(driver({}).items).toEqual([]);
});

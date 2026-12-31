// The Big Numbers block.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/stats/driver.js';

it('leaves out numbers without a label, and labels without a number', () => {
  const full = { number: '1/3', label: 'of students' };
  expect(driver({ items: [full, { number: '5' }, { label: 'people' }] }).items).toEqual([full]);
  expect(driver({}).items).toEqual([]);
});

it('uses smaller letters for all numbers if one of them is long', () => {
  const sizeOf = (...numbers) => driver({ items: numbers.map((number) => ({ number, label: 'x' })) }).size;
  expect(sizeOf('15.78%', '3,306')).toBe('text-stat');
  expect(sizeOf('15.78%', '$28,552,618')).toBe('text-[2.25rem]/[1.2]');
});

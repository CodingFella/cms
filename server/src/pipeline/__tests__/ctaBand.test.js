// The buttons of the call to action.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/cta-band/driver.js';

it('shows only buttons with both a label and an address', () => {
  const tours = { label: 'Tours', url: '/tours' };
  expect(driver({ buttons: [{ label: 'Visit', url: '' }, tours] }).buttons).toEqual([tours]);
  expect(driver({}).buttons).toEqual([]);
});

it('has the background that the editor shows when none is chosen', () => {
  expect(driver({}).background).toBe('brand');
  expect(driver({ background: 'dark' }).background).toBe('dark');
});

it('puts the photo beside the text only when there is one', () => {
  expect(driver({ image: 'med_1', photoPosition: 'beside' }).isBeside).toBe(true);
  expect(driver({ image: 'med_1' }).isBeside).toBe(false);
  expect(driver({ photoPosition: 'beside' }).isBeside).toBe(false);
});

it('is only large when that is chosen', () => {
  expect(driver({}).isLarge).toBe(false);
  expect(driver({ size: 'large' }).isLarge).toBe(true);
});

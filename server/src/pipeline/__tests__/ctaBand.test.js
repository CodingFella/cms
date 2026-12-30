// The looks of the call to action.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/cta-band/driver.js';

it('has the background that the editor shows when none is chosen', () => {
  expect(driver({}).background).toBe('brand');
  expect(driver({ background: 'dark' }).background).toBe('dark');
});

it('puts the photo beside the text only when there is one', () => {
  expect(driver({ image: 'med_1', photoPosition: 'beside' }).isBeside).toBe(true);
  expect(driver({ image: 'med_1' }).isBeside).toBe(false);
  expect(driver({ photoPosition: 'beside' }).isBeside).toBe(false);
});

it('is large when that is chosen, or with a photo behind it', () => {
  expect(driver({}).isLarge).toBe(false);
  expect(driver({ size: 'large' }).isLarge).toBe(true);
  expect(driver({ image: 'med_1' }).isLarge).toBe(true);
  expect(driver({ image: 'med_1', photoPosition: 'beside', size: 'large' }).isLarge).toBe(false);
});

// The buttons of the call to action.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/cta-band/driver.js';

it('shows only buttons with both a label and an address', () => {
  const tours = { label: 'Tours', url: '/tours' };
  expect(driver({ buttons: [{ label: 'Visit', url: '' }, tours] }).buttons).toEqual([tours]);
  expect(driver({}).buttons).toEqual([]);
});

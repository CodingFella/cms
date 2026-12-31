// The Quote block.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/quote/driver.js';

it('takes off quotation marks that were typed, because the template adds them', () => {
  expect(driver({ quote: '“Thank you.”' }).quote).toBe('Thank you.');
  expect(driver({ quote: '"Thank you."' }).quote).toBe('Thank you.');
  expect(driver({ quote: 'They said "yes" to me' }).quote).toBe('They said "yes" to me');
});

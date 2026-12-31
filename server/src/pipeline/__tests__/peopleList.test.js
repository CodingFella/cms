import { expect, it } from 'vitest';
import driver from '../../../../content-types/people-list/driver.js';

const show = (style, siteConfig = {}) => {
  const ann = { title: 'Ann', email: 'ann@example.com', phone: '555-0100' };
  return driver({ style }, { siteConfig, loadTerms: () => [], queryList: () => ({ items: [ann] }) });
};

it('gives people without a photo the picture of the site', () => {
  expect(show('round', { personPhoto: '/none.webp' })).toMatchObject({ noPhoto: '/none.webp', photo: 'square' });
  expect(show('round').noPhoto).toBeUndefined();
});

it('shows contact details where the photo is beside them', () => {
  for (const style of ['beside', 'round']) {
    expect(show(style).items[0]).toMatchObject({ email: 'ann@example.com', phone: '555-0100' });
  }
  expect(show('boxed').items[0]).not.toHaveProperty('email');
});

import { describe, expect, it } from 'vitest';
import driver from '../../../../content-types/people-list/driver.js';

const show = (people, siteConfig, style = 'portraits') =>
  driver({ style }, { siteConfig, loadTerms: () => [], queryList: () => ({ items: people }) });

describe('people without a photo', () => {
  it('get the picture of the site in every style, also if nobody has a photo', () => {
    for (const style of ['boxed', 'framed', 'beside', 'portraits']) {
      const shown = show([{ title: 'Ann' }], { personPhoto: '/none.webp' }, style);
      expect(shown).toMatchObject({ noPhoto: '/none.webp', hasPhotos: true, photo: 'square' });
      expect(shown.look).toBe(style !== 'portraits' && style);
    }
  });

  it('keep an empty space beside others with a photo, if the site has no picture', () => {
    expect(show([{ image: 'med_1' }, {}], {}).hasPhotos).toBe(true);
    expect(show([{}], {}).hasPhotos).toBe(false);
  });
});

it('shows contact details where the photo is beside them', () => {
  const ann = { title: 'Ann', email: 'ann@example.com', phone: '555-0100' };
  expect(show([ann], {}, 'beside').items[0]).toMatchObject({ email: 'ann@example.com', phone: '555-0100' });
  expect(show([ann], {}, 'boxed').items[0]).not.toHaveProperty('email');
});

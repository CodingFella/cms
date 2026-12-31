import { describe, expect, it } from 'vitest';
import driver from '../../../../content-types/people-list/driver.js';

const show = (people, siteConfig, style = 'list') =>
  driver(
    { style },
    { siteConfig, loadTerms: () => [], queryList: () => ({ isList: style === 'list', items: people }) },
  );

describe('people without a photo', () => {
  it('get the picture of the site in every style, also if nobody has a photo', () => {
    for (const style of ['boxed', 'framed', 'list', 'portraits', 'large']) {
      const shown = show([{ title: 'Ann' }], { personPhoto: '/none.webp' }, style);
      expect(shown).toMatchObject({ noPhoto: '/none.webp', hasPhotos: true });
      if (['boxed', 'framed'].includes(style)) expect(shown).toMatchObject({ look: style, photo: 'square' });
      else expect(shown.photoClass).toBeTruthy();
    }
  });

  it('keep an empty space beside others with a photo, if the site has no picture', () => {
    expect(show([{ image: 'med_1' }, {}], {}).hasPhotos).toBe(true);
    expect(show([{}], {}).hasPhotos).toBe(false);
  });
});

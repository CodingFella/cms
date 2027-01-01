// server/src/pipeline/__tests__/story.test.js
import { expect, it } from 'vitest';
import driver from '../../../../content-types/story/driver.js';

it('shows the photo at the right, above the text or only in lists', () => {
  const look = (fields) => {
    const { showPhoto, isPhotoRight } = driver(fields, { meta: { id: 's' }, loadTerms: () => [] });
    return [showPhoto, isPhotoRight];
  };
  expect(look({ image: 'a' })).toEqual([true, true]);
  expect(look({ image: 'a', photoPosition: 'top' })).toEqual([true, false]);
  expect(look({ image: 'a', photoPosition: 'none' })).toEqual([false, false]);
  expect(look({ photoPosition: 'right' })).toEqual([false, false]);
});

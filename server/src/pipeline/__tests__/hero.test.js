// A hero only puts its text in the middle on a photo, and only plays video files.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/hero/driver.js';

it('centers the text only on a photo', () => {
  expect(driver({ image: 'med_1', textPosition: 'center' }).isCentered).toBe(true);
  expect(driver({ image: 'med_1' }).isCentered).toBe(false);
  expect(driver({ textPosition: 'center' }).isCentered).toBe(false);
});

it('plays only files', () => {
  expect(driver({ videoUrl: 'https://a.org/x.mp4' }).video).toBe('https://a.org/x.mp4');
  for (const videoUrl of [undefined, 'http://a.org/x.mp4', 'https://youtube.com/watch?v=1', 'javascript:x.mp4']) {
    expect(driver({ videoUrl }).video).toBeNull();
  }
});

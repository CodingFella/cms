// server/src/pipeline/__tests__/video.test.js
// The video block only ever embeds YouTube.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/video/driver.js';

const embed = (url) => driver({ url }).embedUrl;
const ID = 'aB3-_567890';

it.each([
  `https://www.youtube.com/watch?v=${ID}&t=3`,
  `https://youtu.be/${ID}?si=x`,
  `https://www.youtube.com/embed/${ID}?rel=0`,
  `https://m.youtube.com/shorts/${ID}`,
])('embeds %s without cookies', (url) => {
  expect(embed(url)).toBe(`https://www.youtube-nocookie.com/embed/${ID}`);
});

it.each([
  undefined,
  '',
  'not a link',
  `https://example.com/watch?v=${ID}`,
  `https://youtube.com.example.com/watch?v=${ID}`,
  `https://example.com/?youtu.be/${ID}`,
  'https://www.youtube.com/@channel',
  'https://www.youtube.com/watch?v="><script>',
])('shows nothing for %s', (url) => {
  expect(embed(url)).toBeFalsy();
});

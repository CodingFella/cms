// server/src/pipeline/__tests__/video.test.js
// The video block only ever embeds YouTube and Vimeo.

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
  ['https://vimeo.com/1062951616', ''],
  ['https://vimeo.com/channels/staffpicks/1062951616?share=copy', ''],
  ['https://player.vimeo.com/video/1062951616?autoplay=1', ''],
  ['https://vimeo.com/1062951616/0a1b2c3d4e', '&h=0a1b2c3d4e'],
  ['https://player.vimeo.com/video/1062951616?h=0a1b2c3d4e&badge=0', '&h=0a1b2c3d4e'],
])('embeds %s without tracking', (url, rest) => {
  expect(embed(url)).toBe(`https://player.vimeo.com/video/1062951616?dnt=1&title=0&byline=0&portrait=0${rest}`);
});

it.each([
  undefined,
  '',
  'not a link',
  `https://example.com/watch?v=${ID}`,
  `https://youtube.com.example.com/watch?v=${ID}`,
  `https://example.com/?youtu.be/${ID}`,
  'https://www.youtube.com/@channel',
  'https://vimeo.com/staffpicks',
  'https://vimeo.com.example.com/1062951616',
  'https://www.youtube.com/watch?v="><script>',
])('shows nothing for %s', (url) => {
  expect(embed(url)).toBeFalsy();
});

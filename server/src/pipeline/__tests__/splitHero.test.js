// The video of a split display hero is optional, and never loads anything but a file.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/split-hero/driver.js';

const video = (videoUrl) => driver({ videoUrl }).video;

it('takes the address of an MP4 file', () => {
  expect(video('https://example.com/a/720p.mp4?v=2')).toBe('https://example.com/a/720p.mp4?v=2');
});

it.each([
  undefined,
  '',
  'campus.mp4',
  'http://example.com/a.mp4',
  'https://www.youtube.com/watch?v=aB3-_567890',
  'javascript:alert(1)//.mp4',
])('shows only the photo for %s', (url) => {
  expect(video(url)).toBeNull();
});

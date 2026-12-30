// Where the pages of the live site are here.

import { expect, it } from 'vitest';
import { localPath } from '../site.js';

it('keeps the path of most pages, without their endings', () => {
  expect(localPath('https://www.scu.edu/academics/stories/a-story.html')).toBe('/academics/stories/a-story');
});

it('gives a renamed section its path here, with the pages below it', () => {
  expect(localPath('https://www.scu.edu/globalengagement/')).toBe('/global');
  expect(localPath('https://www.scu.edu/globalengagement/about/')).toBe('/global/about');
  expect(localPath('https://www.scu.edu/globalengagement-news/')).toBe('/globalengagement-news');
});

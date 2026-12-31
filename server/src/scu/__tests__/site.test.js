// Where the pages of the live site are here.

import { expect, it } from 'vitest';
import { localPath, normalize } from '../site.js';

it('keeps the path of most pages, without their endings', () => {
  expect(localPath('https://www.scu.edu/academics/stories/a-story.html')).toBe('/academics/stories/a-story');
});

it('gives a renamed section its path here, with the pages below it', () => {
  expect(localPath('https://www.scu.edu/globalengagement/')).toBe('/global');
  expect(localPath('https://www.scu.edu/globalengagement/about/')).toBe('/global/about');
  expect(localPath('https://www.scu.edu/globalengagement-news/')).toBe('/globalengagement-news');
});

it('tells apart pages whose names there differ only in dashes', () => {
  const folder = 'https://www.scu.edu/giving/your-impact/giving-stories/student-stories/student-profiles-/';
  expect(localPath(`${folder}reyes.html`)).toMatch(/\/student-profiles\/reyes$/);
  expect(localPath(`${folder}reyes--.html`)).toMatch(/\/student-profiles\/christopher-arellano-reyes$/);
});

it('points links to renamed folders and to previews at the page that is there', () => {
  const profiles = 'https://www.scu.edu/giving/your-impact/giving-stories/donor-stories/donor-profiles';
  expect(normalize('https://www.scu.edu/giving/giving-stories/donor-stories/donor-profiles/lipsky.html')).toBe(
    `${profiles}/lipsky.html`,
  );
  expect(normalize('https://t4.scu.edu/terminalfour/preview/20/en/115315/1027216/text/fulltext')).toBe(
    `${profiles}/bird.html`,
  );
});

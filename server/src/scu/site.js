// server/src/scu/site.js
// What the imports know about the live scu.edu: its addresses, and its photos.

import path from 'path';
import slugify from 'slugify';
import { getDraftByPath } from '../models/entries.js';
import { photoId } from './photos.js';

export const LIVE = 'https://www.scu.edu';

// Links that are broken on the live site, and where they were meant to go
const LINK_FIXES = {
  '/academics/undergraduate-programs/learn-from-experience/San%20Jose%20Mayor%20Sam%20Liccido%20thanks%20SCU%20business%20undergraduates%20for%20their%20work.':
    '/academics/stories/boosting-small-businesses.html',
};

// Pages at the top whose path here isn't that of the live site
const RENAMED = { '/aboutscu/': '/about', '/globalengagement/': '/global' };

// Alt texts that say nothing about the photo on the live site, are a credit, or
// are missing because the photo is a background there
const ALT_FIXES = {
  'lg-1609-academics.jpg': 'A student wearing earphones taking notes next to a laptop',
  'graduate-commencement-91-img-web.jpg':
    'Faculty in academic regalia applauding on a stage, beside a speaker at a lectern',
  'lg-1512-npi.jpg': 'San Jose Mayor Sam Liccardo talking to two students in front of balloons',
  '42271822770_927eb47fe0_o.jpg': 'Illustration of a brain made of glowing circuits around a computer chip',
  'https://image.mux.com/g02QumwaIAwHZMRF8s6ZVAmR4xKFsJUoQ2fAU8w00rqN00/thumbnail.jpg?width=1920&time=1':
    'Students walking and skateboarding along a palm-lined path on campus',
  'https://image.mux.com/48KYhEeLXx003iszsFXoarIlCZcub39RI57uUS1FIYUI/thumbnail.jpg?width=1920&time=1':
    'A crowd of cheering students at a game',
  'toby_mcchesneyDONJ9096-web-200x200.jpg': 'Toby McChesney',
  'Sofia-Ervin-Agudelo-Square-2026-360x360.png': 'Sofie Ervin-Agudelo',
  'Blog-Sophia-5.png': 'Sophia',
  'Blog-Jocelyn-5.png': 'Jocelyn',
  'JL15__3755_BioLab_0028-760x258.jpg': 'A student working with cells in a tissue culture lab',
};

/** The library's copy of a photo, with what is wrong on the live site corrected. */
export const importPhoto = ({ url, alt }, options) =>
  photoId(
    {
      // A folder that was renamed, though stories still use its old name
      url: url.replace('/news-amp-events/', '/news--events/'),
      alt: ALT_FIXES[path.basename(url)] || ALT_FIXES[url] || alt,
    },
    options,
  );

/** A link on the live site as an absolute URL that is the same for each spelling. */
export function normalize(href) {
  const url = new URL(href);
  if (!/^(www\.)?scu\.edu$/.test(url.hostname)) return url.href;
  let { pathname } = url;
  pathname = LINK_FIXES[pathname] || pathname;
  if (!/[^/]\.\w+$|\/$/.test(pathname)) pathname += '/';
  return LIVE + pathname + url.search + url.hash;
}

/** Where a page of the live site is here: /a/story.html -> /a/story */
export function localPath(url) {
  const { pathname } = new URL(url);
  const slugs = pathname.replace(/\.html$/, '').split('/').filter(Boolean);
  return `/${slugs.map((slug) => slugify(slug, { lower: true, strict: true })).join('/')}`;
}

/**
 * Makes links of the live site lead to pages that are here.
 * @param {Set<string>} local - Paths that are about to be imported
 */
export const linkerTo = (local) => (href) => {
  if (!/^https?:/.test(href)) return href; // mailto: and tel:
  const url = normalize(href);
  if (!url.startsWith(`${LIVE}/`)) return url;
  const { pathname, hash } = new URL(url);
  const at = RENAMED[pathname] || localPath(url);
  return at !== '/' && (local.has(at) || getDraftByPath(at)) ? at + hash : url;
};

/** Swaps the photos of a block and its items for images in the library. */
export async function withImages([type, { photo, items, ...fields }], options) {
  if (items) {
    fields.items = [];
    for (const { photo: file, ...item } of items) {
      const image = file && (await importPhoto(file, options));
      fields.items.push({ ...item, ...(image && { image }) });
    }
  }
  if (photo) {
    fields.image = await importPhoto(photo, options);
    if (!fields.image && type === 'image') return null;
  }
  return [type, fields];
}

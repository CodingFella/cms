// server/src/scu/site.js
// What the imports know about the live scu.edu: its addresses, and its photos.

import path from 'path';
import slugify from 'slugify';
import { getDraftByPath } from '../models/entries.js';
import { photoId } from './photos.js';

export const LIVE = 'https://www.scu.edu';
export const NEWS = 'https://news.scu.edu';

// Links that are broken on the live site, and where they were meant to go
const LINK_FIXES = {
  '/academics/undergraduate-programs/learn-from-experience/San%20Jose%20Mayor%20Sam%20Liccido%20thanks%20SCU%20business%20undergraduates%20for%20their%20work.':
    '/academics/stories/boosting-small-businesses.html',
};

// Folders that were renamed, though links still use their old names
const FOLDER_FIXES = {
  '/giving/giving-stories/': '/giving/your-impact/giving-stories/',
  '/giving/make-an-impact/santa-clara-fund/student-profiles/':
    '/giving/your-impact/giving-stories/student-stories/student-profiles-/',
  '/giving/make-an-impact/santa-clara-fund/': '/giving/santa-clara-fund/',
};

// Links to previews in T4, which only its users can open, and the pages they show
const PREVIEW = 'https://t4.scu.edu/terminalfour/preview/20/en/115315/';
const DONORS = '/giving/your-impact/giving-stories/donor-stories/donor-profiles';
const PREVIEW_FIXES = {
  [`${PREVIEW}1027215/text/fulltext`]: `${LIVE}${DONORS}/stevens.html`,
  [`${PREVIEW}1027216/text/fulltext`]: `${LIVE}${DONORS}/bird.html`,
};

// Pages whose names there differ only in dashes, which would get the same path here
const STUDENTS = '/giving/your-impact/giving-stories/student-stories/student-profiles-';
const RECIPIENTS = '/giving/scholarships/fr-coz-scholarship/student-profiles';
const PAGE_NAMES = {
  [`${STUDENTS}/-brown.html`]: 'isabella-brown',
  [`${STUDENTS}/reyes--.html`]: 'christopher-arellano-reyes',
  [`${RECIPIENTS}/diaz-------.html`]: 'mikayla-diaz',
};

// Sections whose path here isn't that of the live site
const RENAMED = { '/aboutscu/': '/about', '/globalengagement/': '/global' };

// Alt texts that say nothing about the photo on the live site, are a credit, or
// are missing because the photo is a background there
const ALT_FIXES = {
  'SCF.jpg': 'Students walking and skateboarding on a path under trees',
  'Access-and-Affordability.jpg': 'Students talking in a covered walkway beside a garden',
  'Schools-and-Centers.jpg': 'Students on a staircase in a bright building',
  'ath.jpg': 'The Bronco mascot at a basketball game with a sign that says "Make some noise!"',
  '1-365x362.jpg': 'Members of the Catalá Club with a priest in front of the altar of the Mission Church',
  'Catala-Club-Logo-Trasparent-Background.jpg':
    'Coat of arms of the Catalá Club, with cats, a cross, a church and a bell',
  'DEV-DoG-Banner-2026-1800-x-500-px-1200x333.png': 'Day of Giving, April 8, 2026',
  'WAVEresearch-16by9.gif': 'Simulation of a protein attached to DNA, in two positions',
  'Untitled-design.png': 'Nick, a biomedical major who took part in the NIIMBL eXperience in 2024',
  'Sustainable-Futures-Scholarships-&-Fellowships.png':
    'A person outdoors in a video about the Sustainable Futures Scholarships and Fellowships',
  'Leavey-School-of-Business.png': 'Lucas Hall',
  'Michele-Briana-Kayla-Gaskill---SMALL2-USE-464x360.jpeg':
    'Michele Gaskill with her daughters, Briana and Kayla',
  'Steve-Mike-and-Catherine_2.jpg': 'Steve, Mike and Catherine',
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
  'SCUvsGonzaga-87-2500x1667.jpg': 'Basketball players and a packed student section celebrating at a home game',
  'lacrosse.jpg': 'The women’s lacrosse team in a huddle with their sticks raised',
  'https://www.scu.edu/media/institutional-pages/campus-life/images/laptop.jpg':
    'Students sitting on a stage, making music with laptops',
  'https://www.scu.edu/media/institutional-pages/campus-life/images/orchestra.jpg':
    'A conductor and orchestra performing in the Mission Church',
  'ohlone-life-211x167.jpg': 'A museum display of a traditional Ohlone house in front of a painted landscape',
  'https://www.scu.edu/media/institutional-pages/campus-life/images/amy-tan.jpg': 'Amy Tan speaking at a lectern',
  'elena-mozhvilo-znhEe1cbbQE-unsplash.jpg': 'Watercolor painting of the globe',
  'Worldflagsdark_Aug2023_square.png': 'Flags of many countries on flagpoles',
  'CULTURE_Kelsey-Taylor_Florence-Italy.jpg': 'The marble front and bell tower of the cathedral in Florence, Italy',
  'dancing-square.png': 'People in colorful traditional clothing dancing in a street',
  'SCU_GLOABALENGAG_TEAMPHOTOS.jpg': 'The Global Engagement team in front of Varsi Hall',
  'JL15__3755_BioLab_0028-760x258.jpg': 'A student working with cells in a tissue culture lab',
};

/** The library's copy of a photo, with what is wrong on the live site corrected. */
export const importPhoto = ({ url, alt }, options) =>
  photoId(
    {
      // A folder that was renamed, though stories still use its old name
      url: url.replace('/news-amp-events/', '/news--events/'),
      alt: ALT_FIXES[decodeURIComponent(path.basename(url))] || ALT_FIXES[url] || alt,
    },
    options,
  );

/** A link on the live site as an absolute URL that is the same for each spelling. */
export function normalize(href) {
  const url = new URL(PREVIEW_FIXES[href] || href);
  if (!/^(www\.)?scu\.edu$/.test(url.hostname)) return url.href;
  let { pathname } = url;
  pathname = LINK_FIXES[pathname] || pathname;
  for (const [old, now] of Object.entries(FOLDER_FIXES)) {
    if (pathname.startsWith(old)) pathname = now + pathname.slice(old.length);
  }
  pathname = pathname.replace(/\/{2,}/g, '/');
  if (!/[^/]\.\w+$|\/$/.test(pathname)) pathname += '/';
  return LIVE + pathname + url.search + url.hash;
}

/** Where a page of the live site is here: /a/story.html -> /a/story */
export function localPath(url) {
  let { pathname } = new URL(url);
  const name = PAGE_NAMES[pathname];
  if (name) pathname = `${path.dirname(pathname)}/${name}`;
  for (const [live, here] of Object.entries(RENAMED)) {
    if (pathname.startsWith(live)) pathname = `${here}/${pathname.slice(live.length)}`;
  }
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
  const { hash } = new URL(url);
  const at = localPath(url);
  return at !== '/' && (local.has(at) || getDraftByPath(at)) ? at + hash : url;
};

/** The same for the blocks in a content field, such as an item of an accordion. */
async function contentWithImages(parts, options) {
  const content = [];
  for (const part of parts) {
    const block = part.type ? await withImages([part.type, part.fields], options) : null;
    if (!part.type) content.push(part);
    else if (block) content.push({ type: block[0], fields: block[1] });
  }
  return content;
}

/**
 * Swaps the photos of a block and its items for images in the library. When one
 * can't be fetched, a slide or a photo in a row is left out, and a split display becomes cards.
 */
export async function withImages([type, { photo, items, ...fields }, background], options) {
  if (items) {
    fields.items = [];
    for (const { photo: file, ...item } of items) {
      const image = file && (await importPhoto(file, options));
      const body = Array.isArray(item.body) && (await contentWithImages(item.body, options));
      fields.items.push({ ...item, ...(image && { image }), ...(body && { body }) });
    }
  }
  if (photo) {
    fields.image = await importPhoto(photo, options);
    if (!fields.image && type === 'image') return null;
  }
  const rest = background ? [background] : [];
  if (['carousel', 'photo-grid'].includes(type)) {
    fields.items = fields.items.filter(({ image }) => image);
    if (type === 'photo-grid' && fields.items.length === 1) return ['image', fields.items[0], ...rest];
    if (fields.items.length < 2) return null;
  }
  if (type === 'split-display' && fields.items.some(({ image }) => !image)) {
    const cards = fields.items.map(({ heading, text, image, linkUrl }) => ({
      heading,
      ...(text && { text }),
      ...(image && { image }),
      ...(linkUrl && { url: linkUrl }),
    }));
    return ['cards', { items: cards, columns: '2' }, ...rest];
  }
  return [type, fields, ...rest];
}

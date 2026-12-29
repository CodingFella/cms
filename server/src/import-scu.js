// server/src/import-scu.js
// Copies a section of the live scu.edu into the local database, after
// seed-scu.js has made the pages at the top.
//
//   node server/src/import-scu.js /academics/ [--depth 2] [--replace]
//
// Follows links from the section's page, up to `depth` clicks, but only to pages
// below it. Pages that exist here are left alone unless --replace is given, which
// overwrites their content with that of the live site.
//
// The text comes from the live site each time and isn't in git, like the
// photos, because this repo is public.

import path from 'path';
import { fileURLToPath } from 'url';
import slugify from 'slugify';
import { initDatabase, all, transaction } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import {
  createEntry,
  updateEntry,
  approveEntry,
  deleteEntry,
  getDraftByPath,
  getEntry,
} from './models/entries.js';
import { childrenOf, reorderTree } from './models/tree.js';
import { convertPage } from './scu/convert.js';
import { photoId } from './scu/photos.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const LIVE = 'https://www.scu.edu';
const MAX_RELATED_LINKS = 20;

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
  'lg-1512-npi.jpg': 'San Jose Mayor Sam Liccardo talking to two students in front of balloons',
  '42271822770_927eb47fe0_o.jpg': 'Illustration of a brain made of glowing circuits around a computer chip',
  'toby_mcchesneyDONJ9096-web-200x200.jpg': 'Toby McChesney',
  'JL15__3755_BioLab_0028-760x258.jpg': 'A student working with cells in a tissue culture lab',
};

/** The library's copy of a photo, with what is wrong on the live site corrected. */
const importPhoto = ({ url, alt }) =>
  photoId({
    // A folder that was renamed, though stories still use its old name
    url: url.replace('/news-amp-events/', '/news--events/'),
    alt: ALT_FIXES[path.basename(url)] || alt,
  });

/** A link on the live site as an absolute URL that is the same for each spelling. */
function normalize(href) {
  const url = new URL(href);
  if (!/^(www\.)?scu\.edu$/.test(url.hostname)) return url.href;
  let { pathname } = url;
  pathname = LINK_FIXES[pathname] || pathname;
  if (!/[^/]\.\w+$|\/$/.test(pathname)) pathname += '/';
  return LIVE + pathname + url.search + url.hash;
}

/** Where a page of the live site is here: /a/story.html -> /a/story */
function localPath(url) {
  const { pathname } = new URL(url);
  const slugs = pathname.replace(/\.html$/, '').split('/').filter(Boolean);
  return `/${slugs.map((slug) => slugify(slug, { lower: true, strict: true })).join('/')}`;
}

/** @returns {Promise<string|null>} null for a file or a page that isn't there */
async function fetchPage(url) {
  const res = await fetch(url);
  const isPage = res.ok && res.headers.get('content-type')?.includes('text/html');
  // Some addresses lead out of the section.
  return isPage && normalize(res.url) === url ? res.text() : null;
}

/**
 * The pages of a section, by URL, the ones above always first.
 * @returns {Promise<Map<string, string>>} The HTML of each
 */
async function crawl(root, depth) {
  const pages = new Map();
  const missing = new Set();
  const isInSection = (url) => url.startsWith(root) && !new URL(url).search;

  async function add(url) {
    if (pages.has(url) || missing.has(url)) return;
    const html = await fetchPage(url);
    if (html) pages.set(url, html);
    else missing.add(url);
  }

  await add(root);
  if (!pages.size) throw new Error(`There is no page at ${root}`);
  let level = [root];
  for (let clicks = 1; clicks <= depth; clicks++) {
    const found = new Set();
    for (const url of level) {
      for (const [, href] of (pages.get(url) || '').matchAll(/<a\s[^>]*?href=["']([^"']+)/gi)) {
        try {
          const link = normalize(new URL(href, url).href).split('#')[0];
          if (isInSection(link) && !pages.has(link)) found.add(link);
        } catch {
          // Not an address
        }
      }
    }
    level = [...found];
    for (const url of level) await add(url);
  }

  // A page needs the one above it, even if no link leads there.
  for (const url of [...pages.keys()]) {
    for (let up = new URL('.', url).href; up.length > root.length; up = new URL('..', up).href) {
      await add(up);
    }
  }
  missing.forEach((url) => console.warn(`Skipped ${url}: not a page of this section`));
  return new Map([...pages].sort(([a], [b]) => localPath(a).localeCompare(localPath(b))));
}

/** The name of a video; the live site often only says "Video Feature". */
async function videoTitle({ url, title }) {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (res.ok) return (await res.json()).title;
  } catch {
    // Offline or taken down
  }
  return title || 'Video';
}

/** The blocks beside a page, with the real names of its videos. */
async function withTitles(side) {
  const blocks = [];
  for (const [type, fields] of side) {
    if (type === 'video') blocks.push([type, { ...fields, title: await videoTitle(fields) }]);
    else if (type === 'related-links') {
      blocks.push([type, { ...fields, links: fields.links.slice(0, MAX_RELATED_LINKS) }]);
    } else blocks.push([type, fields]);
  }
  return blocks;
}

/** Swaps the photos of a block and its items for images in the library. */
async function withImages([type, { photo, items, ...fields }]) {
  if (items) {
    fields.items = [];
    for (const { photo: file, ...item } of items) {
      const image = file && (await importPhoto(file));
      fields.items.push({ ...item, ...(image && { image }) });
    }
  }
  if (photo) {
    fields.image = await importPhoto(photo);
    if (!fields.image) return null;
  }
  return [type, fields];
}

/** The hero of a page; without its photo if that can't be fetched. */
async function heroBlock(title, banner) {
  const image = banner && (await importPhoto(banner.photo));
  return [
    'hero',
    {
      headline: { text: title, level: 'h1' },
      ...(image && { image, caption: banner.caption }),
    },
  ];
}

/** Creates a page or replaces its content, and publishes it. */
function savePage({ url, title, blocks, sidebar, ...menuFields }, layout) {
  const at = localPath(url);
  const existing = getDraftByPath(at);
  const parent = getDraftByPath(path.dirname(at));
  const fields = existing
    ? { ...existing.fields }
    : { title, layout, ...(parent && { parent: parent.id }) };
  const page =
    existing || createEntry({ contentType: 'page', fields, slug: path.basename(at) });

  const rowsOf = (list) =>
    list.map(([contentType, blockFields]) => {
      const block = createEntry({ contentType, fields: blockFields, parentId: page.id });
      return { row: [{ blockId: block.id, span: 12 }] };
    });
  updateEntry(page.id, {
    fields: {
      ...fields,
      body: rowsOf(blocks),
      sidebarType: sidebar ? 'menu' : 'inherit',
      sidebar: rowsOf(sidebar || []),
      ...menuFields,
    },
  });
  approveEntry(page.id);
}

/** The item for a page in a section menu, wherever it is. */
function findItem(links, at) {
  for (const item of links) {
    const found = item.url === at ? item : findItem(item.links || [], at);
    if (found) return found;
  }
  return null;
}

/**
 * Puts what is below a page in the order of the live menu, with a link for each
 * item that isn't one of its pages. Pages the menu doesn't have go last.
 */
function saveMenu(at, items) {
  const { id: parent } = getDraftByPath(at);
  for (const child of childrenOf(parent, 'preview')) {
    if (child.entry_type === 'link') deleteEntry(child.id);
  }
  const ids = items.map(({ label, url }) => {
    const page = isBelow(url, at) && getDraftByPath(url);
    if (page) return page.id;
    const link = createEntry({ contentType: 'link', fields: { label, url, parent } });
    approveEntry(link.id);
    return link.id;
  });
  const rest = childrenOf(parent, 'preview').filter(({ id }) => !ids.includes(id));
  reorderTree(parent, [...ids, ...rest.map(({ id }) => id)]);
}

/** Whether a link leads to a page here, right below the one at `at`. */
const isBelow = (url, at) => url.startsWith('/') && path.dirname(url) === at;

/**
 * Points links to the live site at the pages that are now here. Only touches
 * blocks without changes waiting for approval, which it would publish.
 */
function relink(linkTo) {
  let count = 0;
  const rows = all(
    `SELECT id FROM entries WHERE entry_type NOT IN ('page', 'layout') AND status = 'approved'
       AND deleted_at IS NULL AND fields LIKE '%scu.edu/%'`,
  );
  for (const { id } of rows) {
    const before = JSON.stringify(getEntry(id).fields);
    const after = before.replace(/https?:\/\/(?:www\.)?scu\.edu\/[^"\\<\s]*/g, (url) => {
      const link = linkTo(url);
      return link.startsWith('/') ? link : url;
    });
    if (after === before) continue;
    updateEntry(id, { fields: JSON.parse(after) });
    approveEntry(id);
    count++;
  }
  return count;
}

async function importSection(section, { depth, replace }) {
  const root = normalize(new URL(section, LIVE).href);
  const layout = getDraftByPath('/home')?.fields.layout;
  if (!layout) throw new Error('Run seed-scu.js first');

  const found = await crawl(root, depth);
  const local = new Set([...found.keys()].map(localPath));
  const linkTo = (href) => {
    if (!/^https?:/.test(href)) return href; // mailto: and tel:
    const url = normalize(href);
    if (!url.startsWith(`${LIVE}/`)) return url;
    const { pathname, hash } = new URL(url);
    const at = RENAMED[pathname] || localPath(url);
    return at !== '/' && (local.has(at) || getDraftByPath(at)) ? at + hash : url;
  };

  // The menu items below each page, and the blocks beside it. A page gets a
  // sidebar of its own only if it differs from that of the page above.
  const menus = new Map();
  const sides = new Map();
  const pages = [];
  for (const [url, html] of found) {
    const at = localPath(url);
    const { title, banner, blocks, nav } = convertPage(html, url, linkTo);
    const isRoot = url === root;
    menus.set(at, isRoot ? nav.links : findItem(nav.links, at)?.links || []);
    sides.set(at, nav.side);
    const above = sides.get(path.dirname(at));
    const inherits = above
      ? JSON.stringify(nav.side) === JSON.stringify(above)
      : !nav.side.length;

    if (getDraftByPath(at) && !replace) {
      console.log(`  kept      ${at}`);
      continue;
    }
    const content = [];
    for (const block of blocks) content.push(await withImages(block));
    const item = menus.get(path.dirname(at))?.find((link) => link.url === at);
    pages.push({
      url,
      title,
      blocks: [
        await heroBlock(title, banner),
        ...content.filter(Boolean),
      ],
      sidebar: inherits ? null : await withTitles(nav.side),
      sectionMenu: isRoot,
      hideFromMenu: !isRoot && !item,
      menuLabel: item && item.label !== title ? item.label : '',
    });
  }

  // All or nothing: a failed import leaves the site as it was.
  const count = transaction(() => {
    pages.forEach((page) => savePage(page, layout));
    for (const { url } of pages) saveMenu(localPath(url), menus.get(localPath(url)));
    return relink(linkTo);
  })();
  pages.forEach(({ url }) => console.log(`  imported  ${localPath(url)}`));
  console.log(`${pages.length} pages imported, ${count} blocks elsewhere now link to them.`);
}

async function main() {
  const args = process.argv.slice(2);
  const depthAt = args.indexOf('--depth');
  const depth = depthAt < 0 ? 2 : Number(args[depthAt + 1]);
  const section = args.find((arg) => /^\/.+/.test(arg));
  if (!section || !Number.isInteger(depth) || depth < 0) {
    throw new Error('Usage: node server/src/import-scu.js /academics/ [--depth 2] [--replace]');
  }

  initDatabase(path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
  await importSection(section, { depth, replace: args.includes('--replace') });
}

main().catch((err) => {
  console.error('Import failed:', err.message, err.errors || '');
  process.exit(1);
});

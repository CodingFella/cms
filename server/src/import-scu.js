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
// A department, such as /admission/, gets the Department layout, with the name,
// menu and footer that it has there.
//
// The text comes from the live site each time and isn't in git, like the
// photos, because this repo is public.

import path from 'path';
import { fileURLToPath } from 'url';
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
import { departmentLayout } from './scu/layouts.js';
import { importPhoto, LIVE, linkerTo, localPath, normalize, withImages } from './scu/site.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const MAX_RELATED_LINKS = 20;
const AT_ONCE = 5; // pages fetched at the same time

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
    for (let at = 0; at < level.length; at += AT_ONCE) {
      await Promise.all(level.slice(at, at + AT_ONCE).map(add));
    }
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

/** Blocks with the real names of their videos, and no more links than fit. */
async function withTitles(list) {
  const blocks = [];
  for (const block of list) {
    const [type, fields] = block;
    if (type === 'video') blocks.push([type, { ...fields, title: await videoTitle(fields) }]);
    else if (type === 'related-links') {
      blocks.push([type, { ...fields, links: fields.links.slice(0, MAX_RELATED_LINKS) }]);
    } else blocks.push(block);
  }
  return blocks;
}

/**
 * The blocks at the top of a page; without the photo if that can't be fetched.
 * None for a headline that is only the page's title, which shows by itself.
 */
async function heroBlocks(title, banner, split, pageTitle) {
  const image = banner && (await importPhoto(banner.photo, { byName: !banner.isFrame }));
  const headline = { text: title, level: 'h1' };
  const ownHeadline = title !== pageTitle && ['hero', { headline }];
  if (image && !split) return [['hero', { headline, image, caption: banner.caption, photoFocus: banner.focus }]];
  if (!split) return [ownHeadline].filter(Boolean);
  if (image) return [['split-hero', { headline, image, ...split }]];
  // A split display needs its photo, so its parts go below each other.
  return [
    ownHeadline,
    split.text && ['rich-text-section', { body: split.text }],
    split.links.length && ['buttons', { items: split.links, columns: '2' }],
  ].filter(Boolean);
}

/** Creates a page or replaces its content, and publishes it. */
function savePage({ url, title, blocks, sidebar, ...ownFields }) {
  const at = localPath(url);
  const existing = getDraftByPath(at);
  const parent = getDraftByPath(path.dirname(at));
  const fields = existing
    ? { ...existing.fields }
    : { title, ...(parent && { parent: parent.id }) };
  const page =
    existing || createEntry({ contentType: 'page', fields, slug: path.basename(at) });

  const rowsOf = (list) =>
    list.map(([contentType, blockFields, background]) => {
      const block = createEntry({ contentType, fields: blockFields, parentId: page.id });
      return { row: [{ blockId: block.id, span: 12 }], ...(background && { background }) };
    });
  updateEntry(page.id, {
    fields: {
      ...fields,
      body: rowsOf(blocks),
      sidebar: rowsOf(sidebar || []),
      ...ownFields,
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

/**
 * Gives the main page of a department the name, menu and footer that it has on the
 * live site. After all pages are saved, because the menu refers to them.
 */
function saveDepartment(at, { name, url, menu, footer }) {
  const { id, fields } = getDraftByPath(at);
  const items = menu.map(({ label, url: to, showBelow }) => {
    const page = to.startsWith('/') && getDraftByPath(to);
    if (!page) return { label, url: to, showBelow };
    const own = page.fields.menuLabel || page.fields.title;
    return { page: page.id, showBelow, ...(label !== own && { label }) };
  });
  const details = Object.entries(footer).map(([key, value]) => [`department${key}`, value]);
  updateEntry(id, {
    fields: {
      ...fields,
      departmentStart: true,
      departmentName: name === fields.title ? '' : name,
      departmentUrl: url === at ? '' : url,
      departmentMenu: items,
      ...Object.fromEntries(details),
    },
  });
  approveEntry(id);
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
  const mainLayout = getDraftByPath('/home')?.fields.layout;
  if (!mainLayout) throw new Error('Run seed-scu.js first');

  const found = await crawl(root, depth);
  const local = new Set([...found.keys()].map(localPath));
  const linkTo = linkerTo(local);

  // The menu items below each page, and the blocks beside it. A page gets a
  // sidebar of its own only if it differs from that of the page above.
  const converted = [...found].map(([url, html]) => ({
    url,
    at: localPath(url),
    isRoot: url === root,
    ...convertPage(html, url, linkTo),
  }));
  const { department } = converted[0];
  const menus = new Map();
  const sides = new Map();
  const pages = [];
  for (const { url, at, isRoot, title, banner, split, blocks, nav, breadcrumbs, ...page } of converted) {
    const itemsIn = ({ links }) => (isRoot ? links : findItem(links, at)?.links) || [];
    // A page without the menu beside it can still have pages below it in that menu.
    const menu = [nav, ...converted.map((other) => other.nav)].map(itemsIn);
    menus.set(at, menu.find((items) => items.length) || []);
    sides.set(at, nav);
    const above = sides.get(path.dirname(at));
    const inherits = above
      ? above.shown && JSON.stringify(nav.side) === JSON.stringify(above.side)
      : !nav.side.length;
    if (page.department?.name !== department?.name) {
      console.warn(`${at} has the header of ${page.department?.name || 'the main site'} there`);
    }

    if (getDraftByPath(at) && !replace) {
      console.log(`  kept      ${at}`);
      continue;
    }
    const pageTitle = isRoot && department ? department.name : title;
    const content = [];
    for (const block of await withTitles(blocks)) content.push(await withImages(block));
    const item = menus.get(path.dirname(at))?.find((link) => link.url === at);
    pages.push({
      url,
      title: pageTitle,
      blocks: [
        ...(await heroBlocks(title, banner, split, getDraftByPath(at)?.fields.title ?? pageTitle)),
        ...content.filter(Boolean),
      ],
      sidebarType: nav.shown ? (inherits ? 'inherit' : 'menu') : 'none',
      sidebar: nav.shown && !inherits ? await withTitles(nav.side) : null,
      sectionMenu: isRoot,
      // Pages with a sidebar have them by themselves.
      ...(breadcrumbs && !nav.shown && { breadcrumbs }),
      hideFromMenu: !isRoot && !item,
      menuLabel: item && item.label !== title ? item.label : '',
    });
  }

  // All or nothing: a failed import leaves the site as it was.
  const count = transaction(() => {
    // Pages below the first have none of their own, so that they follow it.
    const rootLayout = department ? departmentLayout().id : mainLayout;
    pages.forEach((page) => savePage({ ...page, layout: page.sectionMenu ? rootLayout : '' }));
    for (const { url } of pages) saveMenu(localPath(url), menus.get(localPath(url)));
    if (department && pages.some(({ sectionMenu }) => sectionMenu)) {
      saveDepartment(localPath(root), department);
    }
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
  console.error('Import failed:', err.message, err.fieldErrors || '');
  process.exit(1);
});

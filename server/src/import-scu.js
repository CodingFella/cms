// server/src/import-scu.js
// Copies a section of the live scu.edu into the local database, after
// seed-scu.js has made the pages at the top.
//
//   node server/src/import-scu.js /academics/ [--depth 2] [--replace]
//   node server/src/import-scu.js /cas/ --only faculty,initiatives --skip initiatives/music
//   CMS_DB=copy.db node server/src/import-scu.js /giving/   # to try it on a copy
//   node server/src/import-scu.js /giving/contact-us/ --blocks   # one page's content only
//
// Follows links from the section's page, up to `depth` clicks, but only to pages
// below it. Pages that exist here are left alone unless --replace is given, which
// overwrites their content with that of the live site.
//
// With --only, only the section's page and these folders below it are copied, for a
// section too large for one go; --skip leaves folders out, or with
// "news/*" only what is below that page.
//
// With --blocks, a page that is here already gets the content of the live one, and keeps
// everything else: its place, title, layout, sidebar and settings. One with unpublished
// changes is left alone unless --replace is given.
//
// A department, such as /admission/, gets the Department layout, with the name,
// menu and footer that it has there. So does one inside of it with a header of its
// own, such as /giving/institutional/.
//
// Pages about one person become people, with their photo and a summary, and staff
// with contact details become people below the page that lists them. Stories become
// stories, with their date.
//
// The text comes from the live site each time and isn't in git, like the
// photos, because this repo is public.

import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, transaction } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import {
  createEntry,
  approveEntry,
  deleteEntry,
  getDraftByPath,
  getEntry,
  updateEntry,
} from './models/entries.js';
import { storiesHere } from './models/news.js';
import { childrenOf, reorderTree } from './models/tree.js';
import { headingSlug } from './pipeline/headingIds.js';
import { keepImported, saveRecord, termIds } from './import/records.js';
import { convertPage, isRecord } from './scu/convert.js';
import { alumAsPerson, groupsOf, peopleOf, toLinkedStory, toPerson, toStory, withPeopleLists, withStoryList } from './scu/people.js';
import { departmentAt, departmentTermAt, linkDepartments } from './scu/departments.js';
import { departmentLayout } from './scu/layouts.js';
import { fetchPage, orderStaff, relink, saveDepartment, savePage } from './scu/pages.js';
import { withPhonebookLinks } from './scu/phonebook.js';
import { sectionBanners } from './scu/sectionBanners.js';
import { feedLinks, loadFeeds, storiesElsewhere, withArchive } from './scu/storyFeeds.js';
import { lockupId } from './scu/photos.js';
import { importPhoto, LIVE, linkerTo, localPath, normalize, withImages } from './scu/site.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const MAX_RELATED_LINKS = 20;
const AT_ONCE = 5; // pages fetched at the same time
// Those of departments have names such as music.jpg, which other photos have too.
const BANNER_PHOTOS = { byName: false };

/**
 * The pages of a section, by URL, the ones above always first.
 * `only` and `skip`: folders right below or further below the root, such as "faculty";
 * empty for all, or none.
 * @returns {Promise<Map<string, string>>} The HTML of each
 */
async function crawl(root, depth, { only, skip }) {
  const pages = new Map();
  const missing = new Set();
  const isIn = (folder, url) =>
    folder.endsWith('/*')
      ? url.startsWith(root + folder.slice(0, -1)) && url !== root + folder.slice(0, -1)
      : url.startsWith(`${root}${folder}/`);
  const isBelowOne = (folders, url) => folders.some((folder) => isIn(folder, url));
  const isInSection = (url) =>
    url.startsWith(root) && !new URL(url).search && (!only.length || isBelowOne(only, url)) && !isBelowOne(skip, url);

  async function add(url) {
    if (pages.has(url) || missing.has(url)) return;
    const html = await withPhonebookLinks(await fetchPage(url));
    if (html) {
      await loadFeeds(html);
      pages.set(url, html);
    }
    else missing.add(url);
  }

  await add(root);
  if (!pages.size) throw new Error(`There is no page at ${root}`);
  let level = [root];
  for (let clicks = 1; clicks <= depth; clicks++) {
    const found = new Set();
    for (const url of level) {
      const html = pages.get(url) || '';
      const hrefs = [...html.matchAll(/<a\s[^>]*?href=["']([^"']+)/gi)].map(([, href]) => href);
      for (const href of [...hrefs, ...feedLinks(html)]) {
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
    // A page needs the one above it, even if no link leads there. That one can have
    // links that no other page has.
    for (const url of level.filter((link) => pages.has(link))) {
      const start = new URL(url.endsWith('/') ? '..' : '.', url).href;
      for (let up = start; up.length > root.length; up = new URL('..', up).href) {
        if (pages.has(up)) continue;
        await add(up);
        if (pages.has(up)) level.push(up);
      }
    }
  }
  missing.forEach((url) => console.warn(`Skipped ${url}: not a page of this section`));
  return new Map([...pages].sort(([a], [b]) => localPath(a).localeCompare(localPath(b))));
}

/** The name of a video; the live site often only says "Video Feature", and some names are those of files. */
async function videoTitle({ url, title }, pageTitle) {
  const isName = (text) => /\S\s+\S/.test(text || '');
  try {
    const host = url.includes('vimeo.com') ? 'https://vimeo.com/api/oembed.json?' : 'https://www.youtube.com/oembed?format=json&';
    const res = await fetch(`${host}url=${encodeURIComponent(url)}`);
    const found = res.ok && (await res.json()).title;
    if (isName(found) || (found && !url.includes('vimeo.com'))) return found;
  } catch {
    // Offline or taken down
  }
  return isName(title) ? title : `Video about ${pageTitle}`;
}

/** Blocks with their photos in the library, without images that can't be fetched. */
async function withPhotos(list, options) {
  const blocks = [];
  for (const block of list) blocks.push(await withImages(block, options));
  return blocks.filter(Boolean);
}

/** Blocks with the real names of their videos, also of those inside accordions, and no more links than fit. */
async function withTitles(list, pageTitle) {
  const blocks = [];
  for (const block of list) {
    const [type, fields] = block;
    if (type === 'video') blocks.push([type, { ...fields, title: await videoTitle(fields, pageTitle) }]);
    else if (type === 'accordion') {
      const items = [];
      for (const item of fields.items) {
        const parts = await withTitles(item.body.map((part) => (part.type ? [part.type, part.fields] : ['text', part])), pageTitle);
        const body = parts.map(([name, part]) => (name === 'text' ? part : { type: name, fields: part }));
        items.push({ ...item, body });
      }
      blocks.push([type, { ...fields, items }]);
    } else if (type === 'related-links') {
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
  if (image && !split) {
    const centered = banner.centered && { textPosition: 'center', ...banner.centered };
    return [['hero', { headline, image, caption: banner.caption, photoFocus: banner.focus, ...centered }]];
  }
  if (!split) return [ownHeadline].filter(Boolean);
  if (image) return [['split-hero', { headline, image, ...split }]];
  // A split display needs its photo, so its parts go below each other.
  return [
    ownHeadline,
    split.text && ['rich-text-section', { body: split.text }],
    split.links.length && ['buttons', { items: split.links, columns: '2' }],
  ].filter(Boolean);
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
 * Links to a place in a page, "#d.en.123" on the live site, lead to the heading there,
 * or to the page if that place has none.
 */
function fixAnchors(value, converted) {
  const pages = new Map(converted.map((page) => [page.at, page]));
  return JSON.parse(
    JSON.stringify(value).replace(/(\/[\w/-]*)#(d\.en\.\d+)/g, (link, at, id) => {
      const page = pages.get(at);
      if (!page) return link;
      const after = (page.html.split(`id="${id}"`)[1] || '').replace(/^[^>]*>/, '').replace(/<!--[\s\S]*?-->|&nbsp;/g, '');
      const firstText = after.replace(/<[^>]*>/g, '\n').trim().split('\n')[0];
      const heading = `>${firstText}</h`;
      const isHeading = !!firstText && page.blocks.some(([, { body }]) => body?.includes(heading));
      return isHeading ? `${at}#${headingSlug(firstText)}` : at;
    }),
  );
}

/** The name of the department that a page here is in because of those above it, or undefined. */
function departmentHere(at) {
  for (let up = path.dirname(at); up !== '/'; up = path.dirname(up)) {
    const { departmentStart, departmentName, title } = getDraftByPath(up)?.fields ?? {};
    if (departmentStart) return departmentName || title;
  }
  return undefined;
}

/** Whether a link leads to a page here, right below the one at `at`. */
const isBelow = (url, at) => url.startsWith('/') && path.dirname(url) === at;

/** The term of a tag, made if there is none. */
const tagId = (name) => termIds('tags', [name])[0];

/**
 * What an archive needs besides its list: the stories on other sites that aren't here, as
 * records, and the ids of those that are here, but don't have its department or tag. A story
 * of the live site that belongs where the others go comes with its text.
 * @param {Object[]} records - Those of this import
 */
async function completeArchive({ folder, items, tag }, department, records, linkTo) {
  const here = storiesHere(items.map(({ url }) => url));
  const dates = new Map(records.flatMap(({ path: at, fields }) => [at, fields.externalUrl].map((key) => [key, fields.publishDate])));
  const savedAt = (url) => (url.startsWith(LIVE) ? getDraftByPath(localPath(url)) : null) || getEntry(here.get(url));
  const found = await storiesElsewhere(
    items,
    ({ url }) => dates.get(url) || (url.startsWith(LIVE) && dates.get(localPath(url))) || savedAt(url)?.fields.publishDate,
    linkTo,
  );
  const terms = { ...(department && { departments: [department.name] }), ...(tag && { tags: [tag.name] }) };
  // Some have another name at their old address, so they are only recognized by the new one.
  const moved = storiesHere(found.map(({ url }) => url));
  const added = [];
  for (const story of found.filter(({ url }) => !moved.has(url))) {
    const at = story.url.startsWith(`${LIVE}/`) ? localPath(story.url) : '';
    const isOurs = story.page?.blocks.length && path.dirname(at) === folder;
    added.push({ ...(isOurs ? await toStory(story.page, at, [], linkTo) : await toLinkedStory(story, folder)), terms });
  }
  const [field, term] = tag ? ['tags', tag] : ['departments', department];
  const ids = [...items.map(({ url }) => savedAt(url)), ...[...moved.values()].map((id) => getEntry(id))]
    .filter((story) => term && story?.collection === 'story' && !story.fields[field]?.includes(term.id))
    .map(({ id }) => id);
  return { added, shared: { ids, field, term } };
}

/** Gives stories that are here another department or tag, so that its lists have them too. */
function shareStories({ ids, field, term }) {
  for (const id of ids) {
    const { fields, unpublished_changes: isEdited } = getEntry(id);
    if (isEdited) {
      console.warn(`${fields.title} has unpublished changes, so it isn't in the list of ${term.name}`);
      continue;
    }
    keepImported(id, () => {
      updateEntry(id, { fields: { ...fields, [field]: [...(fields[field] || []), term.id] } });
      approveEntry(id);
    });
  }
}

async function importSection(section, { depth, replace, ...parts }) {
  const root = normalize(new URL(section, LIVE).href);
  const home = getDraftByPath('/home');
  if (!home) throw new Error('Run seed-scu.js first');
  const mainLayout = home.fields.layout || ''; // empty is the default one

  const found = await crawl(root, depth, parts);
  const local = new Set([...found.keys()].map(localPath));
  const linkTo = linkerTo(local);

  // The menu items below each page, and the blocks beside it. A page gets a
  // sidebar of its own only if it differs from that of the page above.
  const converted = [...found].map(([url, html]) => ({
    url,
    at: localPath(url),
    isRoot: url === root,
    html,
    ...alumAsPerson(convertPage(html, url, linkTo, { asRecord: isRecord(html), withPeople: true })),
  }));
  const { department } = converted[0];
  // Departments inside of this one: pages with another header than the one above
  const top = converted[0];
  // One that is below the page with the same header, such as /cas/biology/, only follows it.
  const isInside = !!department && departmentHere(top.at) === department.name;
  const departments = new Map(isInside ? [] : [[top.at, department]]);
  const departmentAbove = (at) => {
    for (let up = path.dirname(at); up !== '/'; up = path.dirname(up)) {
      if (departments.has(up)) return departments.get(up);
    }
    return isInside ? department : null;
  };
  for (const page of converted.slice(1)) {
    if (page.department && page.department.name !== departmentAbove(page.at)?.name) {
      departments.set(page.at, page.department);
    }
  }
  const menus = new Map();
  const sides = new Map();
  const inheritsSide = (at, nav) => {
    const above = sides.get(path.dirname(at));
    return above ? above.shown && JSON.stringify(nav.side) === JSON.stringify(above.side) : !nav.side.length;
  };
  const pages = [];
  const archives = [];
  const people = converted.filter(({ profile, story }) => profile || story).map((page) => ({ page, at: page.at }));
  const profiles = new Set(people.filter(({ page }) => page.profile).map(({ at }) => at));
  const stories = new Set(people.filter(({ page }) => page.story).map(({ at }) => at));
  const sections = sectionBanners(
    converted.filter((page) => !page.profile && !page.story && (replace || !getDraftByPath(page.at))),
  );
  for (const { url, at, isRoot, title, banner, split, blocks: ownBlocks, nav, breadcrumbs, ...page } of converted) {
    if (page.profile || page.story) continue;
    people.push(...peopleOf(ownBlocks, at));
    const term = departmentTermAt(at);
    const listed = withArchive(withPeopleLists(ownBlocks, at, profiles), at, page.html, { linkTo, department: term?.id, tagId });
    if (listed.archive) archives.push({ ...listed.archive, term });
    const blocks = withStoryList(listed.blocks, at, stories);
    const isStart = departments.has(at) && !!departments.get(at);
    const itemsIn = ({ root: top, links }) => {
      const isWhole = top ? top === at : isRoot;
      return (isWhole ? links : findItem(links, at)?.links) || [];
    };
    // A page without the menu beside it can still have pages below it in that menu.
    const menu = [nav, ...converted.map((other) => other.nav)].map(itemsIn);
    const dropdowns = [...departments.values()].flatMap((other) => other?.menu || []);
    // The parts of a department are in its header, if it has no menu for all of them.
    const parts = isStart ? departments.get(at).menu.filter((item) => isBelow(item.url, at)) : [];
    const dropdown = dropdowns.find((item) => item.url === at)?.links || parts;
    menus.set(at, menu.find((items) => items.length) || dropdown);
    sides.set(at, nav);
    const inherits = inheritsSide(at, nav);
    if (department && !page.department) console.warn(`${at} has the header of the main site there`);

    if (getDraftByPath(at) && !replace) {
      console.log(`  kept      ${at}`);
      continue;
    }
    const pageTitle = isStart ? departments.get(at).name : title;
    const isMain = isRoot || isStart || converted.some((other) => other.nav.root === at); // of a section
    const sectionBanner = sections.has(at) ? [sections.get(at)] : [];
    const content = await withPhotos(await withTitles(blocks, pageTitle));
    const item = menus.get(path.dirname(at))?.find((link) => link.url === at);
    pages.push({
      url,
      at,
      title: pageTitle,
      blocks: [
        ...(await withPhotos(sectionBanner, BANNER_PHOTOS)),
        ...(await heroBlocks(title, banner, split, getDraftByPath(at)?.fields.title ?? pageTitle)),
        ...content,
      ],
      sidebarType: nav.shown ? (inherits ? 'inherit' : 'menu') : 'none',
      sidebar: nav.shown && !inherits ? await withPhotos(await withTitles(nav.side, pageTitle)) : null,
      sectionMenu: isMain,
      // Pages with a sidebar have them by themselves.
      // The main page of a section would too, because of its menu.
      ...((breadcrumbs || isStart || isMain) && !nav.shown && { breadcrumbs }),
      // The menu of what is above isn't read here, so one inside of a department stays as it is.
      hideFromMenu: isRoot ? isInside && (getDraftByPath(at)?.fields.hideFromMenu ?? true) : !item,
      menuLabel: item && item.label !== title ? item.label : '',
    });
  }

  for (const details of departments.values()) {
    if (details?.logo) details.logo = await lockupId(details.logo, details.name);
  }

  const records = [];
  for (const { page, at, contact } of people) {
    if (!replace && getDraftByPath(at)) console.log(`  kept      ${at}`);
    else {
      const record = page?.story ? await toStory(page, at, converted, linkTo) : await toPerson(contact || page, at);
      if (page?.nav.shown && !inheritsSide(at, page.nav)) {
        record.fields.sidebarType = 'menu';
        record.sidebar = await withPhotos(page.nav.side);
      }
      const name = page && departmentAt(at);
      if (name) record.terms = { departments: [name] };
      records.push(record);
    }
  }

  const shared = [];
  for (const { term, ...archive } of archives) {
    const { added, shared: others } = await completeArchive(archive, term, records, linkTo);
    records.push(...added);
    shared.push(others);
  }

  // All or nothing: a failed import leaves the site as it was.
  const count = transaction(() => {
    // Pages below the first have none of their own, so that they follow it.
    const rootLayout = isInside ? '' : department ? departmentLayout().id : mainLayout;
    for (const { at, ...page } of fixAnchors(pages, converted)) {
      savePage({ ...page, layout: at === localPath(root) ? rootLayout : '' });
    }
    for (const record of fixAnchors(records, converted)) {
      const { action, note } = saveRecord(record, { replace });
      console.log(`  ${action.padEnd(9)} ${record.path}${note ? `: ${note}` : ''}`);
      if (action === 'invalid') throw new Error(`${record.path} can't be saved`);
    }
    shared.forEach(shareStories);
    for (const { at, blocks } of converted) {
      const staff = groupsOf(blocks, at).map((group) => group.map((person) => person.at));
      if (staff.length && pages.some((page) => page.at === at)) orderStaff(at, staff);
    }
    for (const { url } of pages) saveMenu(localPath(url), menus.get(localPath(url)));
    for (const [at, details] of departments) {
      if (details && pages.some((page) => page.at === at)) saveDepartment(at, fixAnchors(details, converted));
    }
    linkDepartments();
    return relink(linkTo);
  })();
  pages.forEach(({ url }) => console.log(`  imported  ${localPath(url)}`));
  console.log(
    `${pages.length} pages and ${records.length} people and stories imported, ` +
      `${count} blocks elsewhere now link to them.`,
  );
}

/** Replaces the blocks in the body of one page that is here already, and publishes it. */
async function importBlocks(section, { replace }) {
  const url = normalize(new URL(section, LIVE).href);
  const at = localPath(url);
  const page = getDraftByPath(at);
  if (!page || page.collection) throw new Error(`There is no page at ${at} here`);
  if (page.unpublished_changes && !replace) {
    throw new Error(`${at} has unpublished changes; add --replace to lose them`);
  }
  const html = await withPhonebookLinks(await fetchPage(url));
  if (!html) throw new Error(`There is no page at ${url}`);
  await loadFeeds(html);
  const linkTo = linkerTo(new Set());
  const { title, banner, split, blocks, section: ownSection } = convertPage(html, url, linkTo, { withPeople: true });
  const staff = groupsOf(blocks, at);
  const contacts = staff.flat().filter(({ contact }) => !contact.path);
  const term = departmentTermAt(at);
  const { blocks: listed, archive } = withArchive(withPeopleLists(blocks, at, new Set()), at, html, { linkTo, department: term?.id, tagId });
  const content = await withPhotos(await withTitles(listed, title));
  const top = [...sectionBanners([{ at, section: ownSection }]).values()];
  const all = [...(await withPhotos(top, BANNER_PHOTOS)), ...(await heroBlocks(title, banner, split, page.fields.title)), ...content];
  const records = [];
  for (const person of contacts) records.push(await toPerson(person.contact, person.at));
  const { added = [], shared } = archive ? await completeArchive(archive, term, [], linkTo) : {};
  records.push(...added);

  transaction(() => {
    savePage({ url, blocks: all, keepSidebar: true });
    linkDepartments();
    for (const record of records) {
      const { action, note } = saveRecord(record, { replace });
      console.log(`  ${action.padEnd(9)} ${record.path}${note ? `: ${note}` : ''}`);
      if (action === 'invalid') throw new Error(`${record.path} can't be saved`);
    }
    if (shared) shareStories(shared);
    if (staff.length) orderStaff(at, staff.map((group) => group.map((person) => person.at)));
  })();
  console.log(`  imported  ${at}: ${all.length} blocks`);
}

async function main() {
  const args = process.argv.slice(2);
  const depthAt = args.indexOf('--depth');
  const depth = depthAt < 0 ? 2 : Number(args[depthAt + 1]);
  const section = args.find((arg) => /^\/.+/.test(arg));
  const foldersOf = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] || '' : '').split(',').filter(Boolean);
  if (!section || !Number.isInteger(depth) || depth < 0) {
    throw new Error('Usage: node server/src/import-scu.js /academics/ [--depth 2 | --blocks] [--only a,b] [--skip a/c] [--replace]');
  }

  initDatabase(process.env.CMS_DB || path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
  const replace = args.includes('--replace');
  if (args.includes('--blocks')) await importBlocks(section, { replace });
  else await importSection(section, { depth, replace, only: foldersOf('--only'), skip: foldersOf('--skip') });
}

main().catch((err) => {
  console.error('Import failed:', err.message, err.fieldErrors || '');
  process.exit(1);
});

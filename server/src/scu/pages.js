// server/src/scu/pages.js
// What the imports from the live scu.edu do with pages: fetching and saving them,
// and pointing links at them.

import path from 'path';
import { all } from '../db/index.js';
import { keepImported } from '../import/records.js';
import {
  approveEntry,
  createEntry,
  getDraftByPath,
  getEntry,
  updateEntry,
} from '../models/entries.js';
import { getTypeById } from '../types/registry.js';
import { FULL_WIDTH } from './convert.js';
import { linkHeadings, SECTION_BANNER } from './sectionBanners.js';
import { localPath, normalize } from './site.js';

/** @returns {Promise<string|null>} null for a file or a page that isn't there */
export async function fetchPage(url) {
  const res = await fetch(url);
  const isPage = res.ok && res.headers.get('content-type')?.includes('text/html');
  // Some addresses lead out of the section.
  return isPage && normalize(res.url) === url ? res.text() : null;
}

/**
 * Creates a page or replaces its content, and publishes it. A list of people with
 * `section: 'self'` shows those below the page. `keepSidebar`: leaves its blocks alone.
 */
export function savePage({ url, title, blocks, sidebar, keepSidebar = false, ...ownFields }) {
  const at = localPath(url);
  const existing = getDraftByPath(at);
  const parent = getDraftByPath(path.dirname(at));
  const fields = existing
    ? { ...existing.fields }
    : { title, ...(parent && { parent: parent.id }) };
  const page =
    existing || createEntry({ contentType: 'page', fields, slug: path.basename(at) });

  const rowsOf = (list) => {
    // Its links to headings need the blocks that have those.
    const banner = list.find(([contentType]) => contentType === SECTION_BANNER);
    const made = [];
    const rows = list.filter((item) => item !== banner).flatMap(([contentType, blockFields, background], i, others) => {
      if (contentType === FULL_WIDTH) return [];
      const own = blockFields.section === 'self' ? { ...blockFields, section: page.id } : blockFields;
      const block = createEntry({ contentType, fields: own, parentId: page.id });
      made.push(block);
      const fullWidth = others[i - 1]?.[0] === FULL_WIDTH;
      return [
        { row: [{ blockId: block.id, span: 12 }], ...(background && { background }), ...(fullWidth && { fullWidth }) },
      ];
    });
    if (!banner) return rows;
    const block = createEntry({
      contentType: SECTION_BANNER,
      fields: linkHeadings(banner[1], made, at),
      parentId: page.id,
    });
    return [{ row: [{ blockId: block.id, span: 12 }] }, ...rows];
  };
  updateEntry(page.id, {
    fields: {
      ...fields,
      body: rowsOf(blocks),
      ...(!keepSidebar && { sidebar: rowsOf(sidebar || []) }),
      ...ownFields,
    },
  });
  approveEntry(page.id);
}

/** Gives each list of a page's staff its people, in the order that they have on the live site, without those who aren't here. */
export function orderStaff(at, groups) {
  const page = getDraftByPath(at);
  const blocks = page.fields.body.flatMap(({ row }) => row).map(({ blockId }) => getEntry(blockId));
  // The large ones are for profiles, and show all below the page.
  const lists = blocks.filter(
    (block) => getTypeById(block.content_type_id).name === 'people-list' && block.fields.photoSize !== 'large',
  );
  groups.forEach((paths, i) => {
    const { section, ...fields } = lists[i].fields;
    const people = paths.map(getDraftByPath).filter((person) => person?.collection === 'person');
    const chosen = people.map(({ id }) => ({ person: id }));
    updateEntry(lists[i].id, { fields: { ...fields, chosen } });
  });
  approveEntry(page.id);
}

/**
 * Gives the main page of a department the name, menu and footer that it has on the
 * live site. After all pages are saved, because the menu refers to them.
 */
export function saveDepartment(at, { name, url, logo, menu, links, footer }) {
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
      departmentLinks: links,
      ...(logo && { departmentLogo: logo }),
      ...Object.fromEntries(details),
    },
  });
  approveEntry(id);
}

/**
 * Points links to the live site at the pages that are now here, in blocks, people and programs.
 * Only touches those without changes waiting for approval, which it would publish.
 */
export function relink(linkTo) {
  let count = 0;
  const rows = all(
    `SELECT id FROM entries WHERE (entry_type NOT IN ('page', 'layout') OR collection IN ('program', 'person'))
       AND status = 'approved' AND deleted_at IS NULL AND fields LIKE '%scu.edu/%'`,
  );
  for (const { id } of rows) {
    if (getEntry(id).unpublished_changes) continue;
    const before = JSON.stringify(getEntry(id).fields);
    const after = before.replace(/https?:\/\/(?:www\.)?scu\.edu\/[^"\\<\s]*/g, (url) => {
      const link = linkTo(url);
      return link.startsWith('/') ? link : url;
    });
    if (after === before) continue;
    keepImported(id, () => {
      updateEntry(id, { fields: JSON.parse(after) });
      approveEntry(id);
    });
    count++;
  }
  return count;
}

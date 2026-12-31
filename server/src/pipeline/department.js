// server/src/pipeline/department.js
// What a department's site, such as Admission, shows around its pages: its name,
// menu and footer. All departments share one layout. What differs is on the main
// page of each, in the fields that start with `department`.

import { asLive, getEntry } from '../models/entries.js';
import { findLayout } from '../models/pages.js';
import { isScheduled } from '../models/records.js';
import { childrenOf } from '../models/tree.js';
import { getTypeById } from '../types/registry.js';
import { toMenuItem } from './sectionMenu.js';

/**
 * Whether a layout shows department details: one of its blocks has a type with
 * `"department": true` in its schema.
 * @param {import('../models/entries.js').Entry} layout
 */
export function isDepartmentLayout(layout) {
  return (layout.fields.composition || [])
    .flatMap(({ row }) => row)
    .map(({ blockId }) => blockId && getEntry(blockId))
    .some((block) => block && getTypeById(block.content_type_id)?.schema.department);
}

/**
 * The page whose department details a page shows: the nearest one, itself or
 * above, that has its own. If none has, the one that picked the layout, so that
 * picking it is enough to start a department.
 * @param {import('../models/entries.js').Entry} page - As for renderPage
 * @param {import('../models/entries.js').Entry[]} above - From pagesAbove
 * @param {string} mode - 'live' | 'preview'
 * @returns {import('../models/entries.js').Entry}
 */
export function departmentOwner(page, above, mode) {
  const branch = [page, ...above];
  const { from } = findLayout(page, mode);
  return (
    branch.find(({ fields }) => fields.departmentStart) ||
    branch.find(({ id }) => id === from?.id) ||
    page
  );
}

/** A page picked for the menu, as this mode shows it, or null if it doesn't. */
function pickedPage(id, mode) {
  const entry = getEntry(id);
  if (!entry || mode === 'preview') return entry;
  const page = entry.approved_revision_id && asLive(entry);
  return page && !isScheduled(page) ? page : null;
}

/**
 * The menu of a department. Each item was picked by hand: a page, wherever it is,
 * or a label with a URL. Below a page come the pages and links that are below it
 * in the page tree, in that order, without those hidden from navigation.
 * @returns {{ url: string, label: string, current: boolean, items: Object[] }[]}
 */
function buildMenu(items, page, mode) {
  return (items || []).flatMap(({ page: pageId, label, url, showBelow }) => {
    if (!pageId) return label && url ? [{ url, label, current: false, items: [] }] : [];
    const picked = pickedPage(pageId, mode);
    if (!picked) return [];
    const item = toMenuItem(picked, page);
    const below = showBelow === false ? [] : childrenOf(pageId, mode);
    return [
      {
        ...item,
        label: label || item.label,
        items: below
          .filter(({ fields }) => !fields.hideFromMenu)
          .map((entry) => toMenuItem(entry, page)),
      },
    ];
  });
}

/**
 * @param {import('../models/entries.js').Entry} page - As for renderPage
 * @param {import('../models/entries.js').Entry[]} above - From pagesAbove
 * @param {string} mode - 'live' | 'preview'
 * @returns {{ name: string, url: string, logo?: string, menu: Object[], links: Object[], footer: Object }}
 *   logo: the ID of an image that shows in place of the name;
 *   links: extra ones beside the logo, as { label, url };
 *   footer: fields of a site-footer block, only those that are filled
 */
export function buildDepartment(page, above, mode) {
  const owner = departmentOwner(page, above, mode);
  const { fields } = owner;
  const footer = {
    heading: fields.departmentFooterHeading,
    address: fields.departmentAddress,
    columns: fields.departmentColumns,
    socialLinks: fields.departmentSocialLinks,
  };
  return {
    name: fields.departmentName || fields.title,
    url: fields.departmentUrl || toMenuItem(owner, page).url,
    logo: fields.departmentLogo,
    menu: buildMenu(fields.departmentMenu, page, mode),
    links: (fields.departmentLinks || []).filter(({ label, url }) => label && url),
    footer: Object.fromEntries(Object.entries(footer).filter(([, value]) => value?.length)),
  };
}

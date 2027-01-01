// server/src/pipeline/sidebar.js

import { getEntry } from '../models/entries.js';
import { findLayout, pagesAbove, resolveLayout } from '../models/pages.js';
import { departmentOwner, isDepartmentLayout } from './department.js';
import { findSectionBanner } from './sectionBanner.js';
import { buildSectionMenu } from './sectionMenu.js';
import { hasTitle } from './title.js';

/**
 * What a page shows beside its content. The page's `sidebarType` decides, or
 * else that of its layout:
 *
 * - `menu`: the section menu, with the page's own blocks below it
 * - `content`: only the page's own blocks
 * - `none`: no sidebar
 * - `inherit`: what the page above shows, with the page's own blocks below that.
 *   Also what a layout without a choice means. With no page above it is `menu`.
 *
 * @param {import('../models/entries.js').Entry} page - As for renderPage
 * @param {import('../models/entries.js').Entry[]} above - From pagesAbove
 * @param {string} mode - 'live' | 'preview'
 * @returns {{ type: 'menu'|'content'|'none', owners: import('../models/entries.js').Entry[], chosen: boolean }}
 *   owners: the pages whose blocks show, in order. Empty for `none`.
 *   chosen: whether a page or layout picked the type, so that its column shows even
 *   with nothing in it
 */
export function resolveSidebar(page, above, mode) {
  const owners = [];
  for (const entry of [page, ...above]) {
    owners.unshift(entry);
    const type = entry.fields.sidebarType || resolveLayout(entry, mode)?.fields.sidebarType;
    if (type === 'none') return { type, owners: [], chosen: true };
    if (type && type !== 'inherit') return { type, owners, chosen: true };
  }
  return { type: 'menu', owners, chosen: false };
}

/**
 * Whether a page has breadcrumbs. Its `breadcrumbs` field decides; without a
 * choice, a page has them if it has something beside it or is in a section with
 * a menu. A story or person does too, because no menu lists it.
 * @param {import('../models/entries.js').Entry} page
 * @param {import('../models/entries.js').Entry[]} owners - From resolveSidebar
 * @param {boolean} inSection - Whether the page is in a section with a menu
 */
export function hasBreadcrumbs(page, owners, inSection) {
  if (page.path === '/home') return false; // nothing is above it
  return (
    page.fields.breadcrumbs ??
    (inSection || !!page.collection || owners.some(({ fields }) => fields.sidebar?.length))
  );
}

/**
 * The same for the editor, which shows where each part of a draft comes from:
 * the layout, the page above, the section menu and each page's own blocks. Also
 * what the page gets from others besides its sidebar: `inherited`, the layout it
 * has without one of its own, `department`, whose details its layout shows,
 * `breadcrumbs`, whether it has them, or null for the home page, which never does,
 * and `showTitle`, the same for its title, or null for a story or person, which
 * always has it, and `banner`, the page that its section banner comes from, or null if it
 * has none or only its own. `hasColumn`: whether there is a column beside the content at all.
 * `from` is the page that picked the layout, or null for the default.
 * @param {import('../models/entries.js').Entry} page
 */
export function describeSidebar(page) {
  const above = pagesAbove(page, 'preview');
  const { type, owners, chosen } = resolveSidebar(page, above, 'preview');
  const { layout, from } = findLayout(page, 'preview');
  const inherited = findLayout({ ...page, fields: { ...page.fields, layout: '' } }, 'preview');
  const owner =
    layout && isDepartmentLayout(layout) ? departmentOwner(page, above, 'preview') : null;
  const menu = buildSectionMenu(page, above, 'preview');
  const banner = findSectionBanner(page, 'preview', undefined, above);
  const nameOf = ({ id, fields }) => ({ id, title: fields.title });

  return {
    type,
    hasColumn:
      type !== 'none' &&
      (chosen || (type === 'menu' && !!menu) || owners.some(({ fields }) => fields.sidebar?.length)),
    layout: layout && {
      id: layout.id,
      name: layout.fields.name,
      sidebarType: layout.fields.sidebarType || 'inherit',
      hasBlocks: !!layout.fields.composition?.length,
    },
    inherited: {
      layout: inherited.layout?.fields.name || null,
      from: inherited.from && nameOf(inherited.from),
      levels: above.findIndex(({ id }) => id === inherited.from?.id) + 1,
    },
    department: owner && {
      page: nameOf(owner),
      name: owner.fields.departmentName || owner.fields.title,
      items: owner.fields.departmentMenu?.length || 0,
      byLayout: owner.id === from?.id, // so it always has details of its own
    },
    parent: above[0] ? nameOf(above[0]) : null,
    menu,
    banner: banner && banner.owner.id !== page.id ? nameOf(banner.owner) : null,
    breadcrumbs: page.path === '/home' ? null : hasBreadcrumbs(page, owners, !!menu),
    showTitle: page.collection ? null : hasTitle(page, 'preview'),
    parts: owners.map((owner) => ({
      page: nameOf(owner),
      blocks: (owner.fields.sidebar || [])
        .flatMap(({ row }) => row)
        .map(({ blockId }) => blockId && getEntry(blockId))
        .filter(Boolean)
        .map(({ id, content_type_id, fields }) => ({ id, content_type_id, fields })),
    })),
  };
}

// server/src/pipeline/sidebar.js

import { getEntry } from '../models/entries.js';
import { pagesAbove, resolveLayout } from '../models/pages.js';
import { buildSectionMenu } from './sectionMenu.js';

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
 * @returns {{ type: 'menu'|'content'|'none', owners: import('../models/entries.js').Entry[] }}
 *   owners: the pages whose blocks show, in order. Empty for `none`
 */
export function resolveSidebar(page, above, mode) {
  const owners = [];
  for (const entry of [page, ...above]) {
    owners.unshift(entry);
    const type = entry.fields.sidebarType || resolveLayout(entry, mode)?.fields.sidebarType;
    if (type === 'none') return { type, owners: [] };
    if (type && type !== 'inherit') return { type, owners };
  }
  return { type: 'menu', owners };
}

/**
 * The same for the editor, which shows where each part of a draft comes from:
 * the layout, the page above, the section menu and each page's own blocks.
 * @param {import('../models/entries.js').Entry} page
 */
export function describeSidebar(page) {
  const above = pagesAbove(page, 'preview');
  const { type, owners } = resolveSidebar(page, above, 'preview');
  const layout = resolveLayout(page, 'preview');
  const nameOf = ({ id, fields }) => ({ id, title: fields.title });

  return {
    type,
    layout: layout && {
      id: layout.id,
      name: layout.fields.name,
      sidebarType: layout.fields.sidebarType || 'inherit',
      hasBlocks: !!layout.fields.composition?.length,
    },
    parent: above[0] ? nameOf(above[0]) : null,
    menu: buildSectionMenu(page, above, 'preview'),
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

// server/src/pipeline/sectionMenu.js

import Handlebars from 'handlebars';
import { childrenOf } from '../models/tree.js';

const esc = Handlebars.escapeExpression;

/**
 * A page or link as a menu shows it.
 * @param {import('../models/entries.js').Entry} entry
 * @param {{ id: string }} page - The page that the menu is on
 */
export function toMenuItem({ id, entry_type: type, path, fields }, page) {
  const [url, label] =
    type === 'link'
      ? [fields.url, fields.label]
      : [path === '/home' ? '/' : path, fields.menuLabel || fields.title];
  return { id, url, label, current: id === page.id };
}

/**
 * The menu of the section a page is in: the pages and links below the nearest
 * page, itself or above, that has `sectionMenu` on. Pages below those only show
 * in the branch the page is in.
 *
 * A page with `hideFromMenu` isn't listed, and nor is anything below it. On such
 * a page, the pages above it still show as its branch.
 *
 * @param {import('../models/entries.js').Entry} page - As for renderPage
 * @param {import('../models/entries.js').Entry[]} above - The pages above it,
 *   nearest first
 * @param {string} mode - 'live' | 'preview'
 * @returns {{ id: string, url: string, label: string, current: boolean, items: object[] }|null}
 *   The section's main page with its items, or null for a page that is in no
 *   section. Items are alike, and only have `items` in the page's own branch
 */
export function buildSectionMenu(page, above, mode) {
  const branch = [page, ...above];
  const root = branch.find(({ fields }) => fields.sectionMenu);
  if (!root) return null;
  const inBranch = new Set(branch.map(({ id }) => id));

  const itemsBelow = (pageId) =>
    childrenOf(pageId, mode)
      .filter(({ fields }) => !fields.hideFromMenu)
      .map((entry) => ({
        ...toMenuItem(entry, page),
        ...(inBranch.has(entry.id) && { items: itemsBelow(entry.id) }),
      }));

  const items = itemsBelow(root.id);
  return items.length ? { ...toMenuItem(root, page), items } : null;
}

/** @returns {string} The menu as HTML, empty for a page that is in no section */
export function renderSectionMenu(page, above, mode) {
  const menu = buildSectionMenu(page, above, mode);
  if (!menu) return '';

  const renderLink = ({ url, label, current }) =>
    `<a href="${esc(url)}"${current ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
  const renderList = (items) =>
    items.length ? `<ul>${items.map(renderItem).join('')}</ul>` : '';
  const renderItem = (item) =>
    item.items
      ? `<li class="is-branch">${renderLink(item)}${renderList(item.items)}</li>`
      : `<li>${renderLink(item)}</li>`;

  return `<nav class="section-menu" aria-label="${esc(menu.label)} section"><p class="section-menu-title">${renderLink(menu)}</p>${renderList(menu.items)}</nav>`;
}

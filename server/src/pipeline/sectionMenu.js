// server/src/pipeline/sectionMenu.js

import Handlebars from 'handlebars';
import { childrenOf } from '../models/tree.js';

const esc = Handlebars.escapeExpression;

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
 * @returns {string} HTML, empty for a page that is in no section
 */
export function renderSectionMenu(page, above, mode) {
  const branch = [page, ...above];
  const root = branch.find(({ fields }) => fields.sectionMenu);
  if (!root) return '';
  const inBranch = new Set(branch.map(({ id }) => id));

  function renderLink({ id, entry_type: type, path, fields }) {
    const current = id === page.id ? ' aria-current="page"' : '';
    const [url, label] =
      type === 'link' ? [fields.url, fields.label] : [path, fields.menuLabel || fields.title];
    return `<a href="${esc(url)}"${current}>${esc(label)}</a>`;
  }

  function renderList(pageId) {
    const items = childrenOf(pageId, mode)
      .filter(({ fields }) => !fields.hideFromMenu)
      .map((item) =>
        inBranch.has(item.id)
          ? `<li class="is-branch">${renderLink(item)}${renderList(item.id)}</li>`
          : `<li>${renderLink(item)}</li>`,
      );
    return items.length ? `<ul>${items.join('')}</ul>` : '';
  }

  const list = renderList(root.id);
  if (!list) return '';
  const name = esc(root.fields.menuLabel || root.fields.title);
  return `<nav class="section-menu" aria-label="${name} section"><p class="section-menu-title">${renderLink(root)}</p>${list}</nav>`;
}

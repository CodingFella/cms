// editor/src/utils/sectionTree.js
// Which rows the page tree of a SectionField has, as it is opened and searched.

import { getPagePath, isLink, treeLabel } from '@/hooks/usePageTree';

/** What is typed, as lowercase words. */
export const searchWords = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);

/**
 * The pages that match a search: each word is somewhere in the names of the page
 * and those above it, and at least one is in its own. So "engineering news" finds
 * the News of Engineering, and "engineering" not every page below it.
 *
 * @param {string} text
 * @param {Object} pageMap - pages keyed by id
 * @returns {Set<string>|null} Ids; null when nothing is typed
 */
export function findSections(text, pageMap) {
  const words = searchWords(text);
  if (!words.length) return null;
  const found = Object.values(pageMap).filter((page) => {
    if (isLink(page)) return false;
    const own = treeLabel(page).toLowerCase();
    if (!words.some((word) => own.includes(word))) return false;
    const path = getPagePath(page.id, pageMap).map(treeLabel).join('\n').toLowerCase();
    return words.every((word) => path.includes(word));
  });
  return new Set(found.map(({ id }) => id));
}

/**
 * The match that was most likely meant: the shortest name that starts with a word
 * of the search, so "res" goes to "Research" before "Research Opportunities".
 * @param {string} text
 * @param {{ page: Object }[]} rows - Of the matches
 */
export function closestSection(text, rows) {
  const words = searchWords(text);
  const nameOf = ({ page }) => treeLabel(page).toLowerCase();
  return rows
    .filter((row) => words.some((word) => nameOf(row).startsWith(word)))
    .sort((a, b) => nameOf(a).length - nameOf(b).length)[0];
}

/**
 * The visible rows, top to bottom. Links are left out: nothing can be below them.
 *
 * @param {Object} pageMap
 * @param {(id: string) => boolean} isOpen
 * @param {Set<string>|null} matches - From findSections. With it, only these
 *   and the pages above them show
 * @returns {{ page: Object, depth: number, expanded?: boolean, position: number,
 *   size: number }[]} expanded: only for pages with others below; position: its
 *   place among the `size` rows with the same parent, from 1
 */
export function sectionRows(pageMap, isOpen, matches) {
  const shown =
    matches && new Set([...matches].flatMap((id) => getPagePath(id, pageMap).map((p) => p.id)));
  const rows = [];
  function add(pages, depth) {
    const visible = pages.filter((page) => !isLink(page) && (!shown || shown.has(page.id)));
    visible.forEach((page, i) => {
      const below = page.children.filter((child) => !isLink(child) && (!shown || shown.has(child.id)));
      const expanded = below.length ? !!shown || isOpen(page.id) : undefined;
      rows.push({ page, depth, expanded, position: i + 1, size: visible.length });
      if (expanded) add(below, depth + 1);
    });
  }
  add(Object.values(pageMap).filter((page) => !pageMap[page.parent_id]), 0);
  return rows;
}

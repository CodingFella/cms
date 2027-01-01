// server/src/models/links.js
// What the links in texts lead to. They hold a URL, not an entry's id.

import { all, get } from '../db/index.js';
import { getDraftByPath } from './entries.js';
import { getAllTypes } from '../types/registry.js';
import { hasOwnPage } from './records.js';

const LIMIT = 20;

// The site root is the page slugged "home", as in api/public.js.
const HOME = '/home';
const urlOf = (path) => (path === HOME ? '/' : path);

/**
 * The page, story or person that a URL leads to, with its draft.
 * @param {string} url
 * @returns {{ page: import('./entries.js').Entry, rest: string }|null} rest: the
 *   URL's query and anchor. Null when it doesn't lead to a page here
 */
export function findLinkedPage(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return null;
  const [, path, rest] = url.match(/^([^?#]*)(.*)$/s);
  const page = getDraftByPath(path.replace(/\/+$/, '') || HOME);
  return page && hasOwnPage(page) ? { page, rest } : null;
}

const toOption = ({ path, ...option }) => ({ ...option, url: urlOf(path) });

/**
 * Find pages, stories and people to link to, by part of their title or path.
 * Pages of the page tree come before stories and people.
 * @param {string} search
 * @returns {{ id: string, label: string, url: string }[]}
 */
export function searchLinks(search) {
  const text = search.trim();
  const listOnly = getAllTypes().filter(({ schema }) => schema.listOnly).map(({ name }) => name);
  return all(
    `SELECT id, label, path FROM (
       SELECT id, path, collection, coalesce(json_extract(fields, '$.title'), slug) AS label
       FROM entries WHERE entry_type = 'page' AND deleted_at IS NULL
         AND (collection IS NULL OR (json_extract(fields, '$.hasPage') IS NOT 0
           AND collection NOT IN (SELECT value FROM json_each(?))
           AND (coalesce(json_extract(fields, '$.externalUrl'), '') = ''
             OR coalesce(json_array_length(fields, '$.body'), 0) > 0)
           AND id NOT IN (SELECT entry_id FROM news_copies))))
     WHERE instr(lower(label), lower(?)) OR instr(path, lower(?))
     ORDER BY instr(lower(label), lower(?)) = 0, collection IS NOT NULL,
       length(label), label COLLATE NOCASE LIMIT ?`,
    [JSON.stringify(listOnly), text, text, text, LIMIT],
  ).map(toOption);
}

/** The pages right below one page of the page tree, or on the top level (null), in order. */
const childrenOf = (id) =>
  all(
    `SELECT id, path, coalesce(json_extract(fields, '$.title'), slug) AS label FROM entries
     WHERE parent_id IS ? AND entry_type = 'page' AND collection IS NULL AND deleted_at IS NULL
     ORDER BY position, created_at, rowid LIMIT ?`,
    [id, LIMIT],
  ).map(toOption);

/**
 * Pages to suggest before anything is typed: those below a page, or else those
 * beside it. Without a page, those on the top level.
 * @param {string} [pageId]
 */
export function suggestLinks(pageId) {
  const below = pageId ? childrenOf(pageId) : [];
  if (below.length) return below;
  const page = pageId && get('SELECT parent_id FROM entries WHERE id = ?', [pageId]);
  return childrenOf(page?.parent_id ?? null).filter(({ id }) => id !== pageId);
}

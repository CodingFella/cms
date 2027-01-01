// server/src/pipeline/sectionBanner.js
// The banner that a page and those below it can share: the name of their part of the site,
// with links to the headings of the page that it is on.
//
// It is a block in a page's body, of the type with `"sectionBanner": true`, and always
// goes at the top. With `showBelow`, the pages below show it too. One of those can have a
// block of its own without a title, for links of its own in the same banner.

import { findHeading, headingsOf, isHeadingLink } from '../headings.js';
import { getApprovedFields, getEntry } from '../models/entries.js';
import { pagesAbove } from '../models/pages.js';
import { getTypeById, schemaOf } from '../types/registry.js';
import { renderEntry } from './composition.js';

const isBanner = (block) => !!getTypeById(block?.content_type_id)?.schema.sectionBanner;

const blockOf = (blockId, drafts) => drafts?.get(blockId) ?? (blockId && getEntry(blockId));

/** The blocks of a page's body, with the fields to show. */
const blocksOf = (page, mode, drafts) =>
  (page.fields.body || [])
    .flatMap(({ row }) => row)
    .map(({ blockId }) => blockOf(blockId, drafts))
    .filter((block) => block && !(mode === 'live' && block.status === 'inactive'))
    .map((block) => ({
      ...block,
      fields: mode === 'live' ? getApprovedFields(block) : block.fields,
    }))
    .filter(({ fields }) => fields);

/** The rows of a page's body without its section banner, which has a place of its own. */
export const withoutSectionBanners = (body = [], drafts) =>
  (body || []).filter(({ row }) => !isBanner(blockOf(row[0]?.blockId, drafts)));

const ownBanner = (page, mode, drafts) => blocksOf(page, mode, drafts).find(isBanner);

/** How the banner looks. Only one with a title decides that. */
const LOOK = ['style', 'departmentMenu'];

const isFilled = (value) => value !== undefined && value !== null && value !== '' && value.length !== 0;

/** The banner that pages below the first of these pages get: { block, owner }, or null. */
function sharedBanner([page, ...above], mode) {
  if (!page) return null;
  const block = ownBanner(page, mode);
  const further = sharedBanner(above, mode);
  // One without a title only adds links to what its page gets from above.
  return block?.fields.showBelow && (block.fields.title || !further) ? { block, owner: page } : further;
}

/**
 * The section banner of a page, its own or that of a page above it.
 * @param {import('../models/entries.js').Entry} page
 * @param {string} mode - 'live' | 'preview'
 * @param {Map<string, import('../models/entries.js').Entry>} [drafts] - See renderPage
 * @param {import('../models/entries.js').Entry[]} [above] - From pagesAbove
 * @returns {{ block: Object, owner: import('../models/entries.js').Entry, isCurrent: boolean,
 *   isHeadline: boolean }|null} `block`: with the fields to show. `owner`: the page that
 *   its title is about, and `isCurrent` whether that is this one. `isHeadline`: whether its
 *   title is that of the page too, which then doesn't show again below it
 */
export function findSectionBanner(page, mode, drafts, above = pagesAbove(page, mode)) {
  const own = ownBanner(page, mode, drafts);
  const shared = own?.fields.title ? null : sharedBanner(above, mode);
  if (!own && !shared) return null;

  const owner = shared?.owner ?? page;
  const filled = Object.entries(own?.fields || {}).filter(
    ([name, value]) => isFilled(value) && !(shared && LOOK.includes(name)),
  );
  const fields = { ...shared?.block.fields, ...Object.fromEntries(filled) };
  fields.title ||= owner.fields.title;
  fields.links = own?.fields.links || []; // those of another page lead to its own headings
  return {
    block: { ...(own ?? shared.block), fields },
    owner,
    isCurrent: owner.id === page.id,
    isHeadline:
      !page.collection && page.fields.showTitle !== true && fields.title === page.fields.title,
  };
}

/**
 * The links of a section banner, with the headings that they lead to.
 * @returns {{ label: string, url: *, heading?: { block: string, text: string, nth: number } }[]}
 *   `heading`: as placeHeadingIds takes it. Links to one that is gone are left out
 */
export function readSectionLinks(page, { block }, mode, drafts) {
  const links = block.fields.links.filter(({ url }) => url);
  if (!links.some(({ url }) => isHeadingLink(url))) return links;

  const headings = headingsOf(
    blocksOf(page, mode, drafts)
      .filter((other) => !isBanner(other))
      .map(({ id, content_type_id: type, fields }) => ({ id, fields, schema: getTypeById(type)?.schema })),
    schemaOf,
  );
  return links.flatMap((link) => {
    if (!isHeadingLink(link.url)) return [link];
    const heading = findHeading(link.url, headings);
    if (!heading) return [];
    const { block: id, index, text } = heading;
    const nth = headings.filter((h) => h.block === id && h.text === text && h.index < index).length;
    return [{ ...link, heading: { block: id, text, nth } }];
  });
}

/**
 * @param {ReturnType<typeof findSectionBanner>} banner
 * @param {ReturnType<typeof readSectionLinks>} links
 * @param {(string|undefined)[]} ids - Of the headings in `links`, in order
 * @param {import('./context.js').Context} context - That of the page
 */
export function renderSectionBanner({ block, owner, isCurrent, isHeadline }, links, ids, context) {
  const rest = [...ids];
  const sectionLinks = links.map(({ label, url, heading }) => {
    if (!heading) return { label, url };
    const id = rest.shift();
    return { label: label || heading.text, url: id && `#${id}` };
  });
  const path = owner.path === '/home' ? '/' : owner.path;
  const section = {
    links: sectionLinks.filter(({ url }) => url),
    url: isCurrent ? null : path,
    path,
    isHeadline,
  };
  return renderEntry(block, getTypeById(block.content_type_id), { ...context, section });
}

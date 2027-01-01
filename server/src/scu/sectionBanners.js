// server/src/scu/sectionBanners.js
// The banners with the name of a section, which every page of it has on the live site. Here
// the page at the top has it, and shows it on the pages below.

import path from 'path';
import { headingsOf, toHeadingLink } from '../headings.js';
import { getDraftByPath } from '../models/entries.js';
import { findSectionBanner } from '../pipeline/sectionBanner.js';
import { getTypeById, schemaOf } from '../types/registry.js';
import { isDepartment } from './departments.js';

export const SECTION_BANNER = 'section-banner';
const MAX_LINKS = 8;
const MAX_LABEL = 40;

/** What a page that is here already shows on those below it, or null. */
function shownHere(at) {
  const above = getDraftByPath(path.dirname(at));
  if (!above) return null;
  const { block } = findSectionBanner({ ...above, id: null, parent_id: above.id, fields: {} }, 'preview') || {};
  return block?.fields ?? null;
}

/** "Department of" shows by itself above the name of a department that is in the list of those. */
const isGiven = (kicker, title) => /^department of$/i.test(kicker) && isDepartment(title);

const limit = ({ links, kicker, ...section }) => ({
  ...section,
  ...(kicker && !isGiven(kicker, section.title) && { kicker }),
  links: links
    .slice(0, MAX_LINKS)
    .map(({ label, ...link }) => (label && label.length <= MAX_LABEL ? { label, ...link } : link)),
});

/**
 * @param {{ at: string, section: Object|null }[]} pages - Those that are being imported,
 *   with `section` as from convertPage
 * @param {(at: string) => Object|null} [above] - What a page gets from one that is here
 * @returns {Map<string, [string, Object]>} The block for each page that needs one. One with
 *   the same title as on a page above only has the links of its own page
 */
export function sectionBanners(pages, above = shownHere) {
  const own = new Map();
  const blocks = new Map();
  const withOne = pages.filter(({ section }) => section);
  for (const { at, section } of withOne.toSorted((a, b) => a.at.split('/').length - b.at.split('/').length)) {
    const { links, ...banner } = limit(section);
    let up = path.dirname(at);
    while (up !== '/' && !own.has(up)) up = path.dirname(up);
    const owner = own.get(up);
    if (owner?.title === banner.title) owner.showBelow = true;
    if (owner?.title === banner.title || (!owner && above(at)?.title === banner.title)) {
      if (links.length) blocks.set(at, [SECTION_BANNER, { links }]);
      continue;
    }
    const fields = { ...banner, links };
    own.set(at, fields);
    blocks.set(at, [SECTION_BANNER, fields]);
  }
  return blocks;
}

/**
 * The fields of a banner with its links to headings ({ toHeading: text }) as they are stored.
 * One to a heading that isn't here is left out.
 * @param {import('../models/entries.js').Entry[]} blocks - Of its page
 */
export function linkHeadings(fields, blocks, at) {
  const headings = headingsOf(
    blocks.map(({ id, content_type_id: type, fields: own }) => ({
      id,
      schema: getTypeById(type).schema,
      fields: own,
    })),
    schemaOf,
  );
  const links = (fields.links || []).flatMap((link) => {
    const { toHeading: text } = link.url;
    if (!text) return [link];
    const heading = headings.find((h) => h.text === text);
    if (!heading) console.warn(`${at} has no heading "${text}" for the link in its banner`);
    return heading ? [{ ...link, url: toHeadingLink(heading) }] : [];
  });
  return { ...fields, links };
}

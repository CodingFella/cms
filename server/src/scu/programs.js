// server/src/scu/programs.js
// The majors and minors of the live scu.edu, which has one card for each department.

import slugify from 'slugify';

/** To compare names: "Art & Art History" is "Art and Art History". */
const keyOf = (name) => name.toLowerCase().replaceAll('&', 'and').replace(/\s+/g, ' ').trim();

const plain = (html) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** The links of a page's text below one of its headings, as { name, url }. */
export function linksBelow(blocks, heading) {
  const html = blocks.map(([, { body }]) => body || '').join('');
  const [, part = ''] = html.split(new RegExp(`<h2>${heading}</h2>`));
  return [...part.split('<h2>')[0].matchAll(/<a href="([^"]+)">(.*?)<\/a>/g)].map(([, url, name]) => ({
    name: plain(name),
    url: plain(url),
  }));
}

/** Whether a block has the cards with lines such as "Major: Biology". */
export const isProgramCards = ([type, { items }]) =>
  type === 'cards' && items.every(({ text }) => /^<p>(Major|Minor)s?:/.test(text || ''));

/** The names after "Major:" and "Minor:", each with what it is offered as. */
function readOffers(lines, heading) {
  const offers = new Map();
  for (const line of lines.split(/<br\s*\/?>/).map(plain)) {
    const [, kind, names] = line.match(/^(Major|Minor)s?:\s*(.+)$/) || [];
    if (!kind) throw new Error(`${heading}: can't read "${line}"`);
    // A name can have commas itself: "Arabic, Islamic, and Middle Eastern Studies".
    const list = keyOf(names) === keyOf(heading) ? [names] : names.split(',').map((name) => name.trim());
    for (const name of list) offers.set(name, [...(offers.get(name) || []), kind.toLowerCase()]);
  }
  return [...offers].map(([name, kinds]) => ({ name, offeredAs: kinds.length > 1 ? 'both' : kinds[0] }));
}

/**
 * The programs on cards. A card's photo and text go to the program that it is about:
 * its only one, or the one of the same name. Otherwise they are about the department.
 * @param {Object[]} cards - Items of `cards` blocks
 * @param {{ name: string, url: string }[]} departments - Cards for anything else are for
 *   interdisciplinary programs
 * @returns {{ programs: Object[], departments: Object[] }} Programs as { name, slug,
 *   offeredAs, department?, url, photo?, summary }, and those departments that have
 *   some as { name, url, description }
 */
export function readPrograms(cards, departments) {
  const byKey = new Map(departments.map((department) => [keyOf(department.name), department]));
  const programs = [];
  const found = [];
  for (const { heading, url, photo, text } of cards) {
    const [lines, ...paragraphs] = [...text.matchAll(/<p>(.*?)<\/p>/gs)].map(([, line]) => line);
    const summary = paragraphs.map(plain).filter(Boolean).join('\n\n');
    const department = byKey.get(keyOf(heading.text));
    const offers = readOffers(lines, heading.text);
    const subject = offers.length === 1 ? offers[0] : offers.find(({ name }) => keyOf(name) === keyOf(heading.text));
    if (department) found.push({ ...department, description: subject ? '' : summary });
    for (const offer of offers) {
      programs.push({
        ...offer,
        slug: slugify(offer.name, { lower: true, strict: true }),
        url,
        ...(department && { department: department.name }),
        ...(offer === subject && photo && { photo }),
        summary: offer === subject ? summary : '',
      });
    }
  }
  return { programs, departments: found };
}

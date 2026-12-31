// server/src/scu/policies.js
// The policies of scu.edu/university-policies/: the terms they are sorted by, and
// how to read their pages there. import-policies.js saves them here.

import { parseDocument, DomUtils } from 'htmlparser2';
import { createTerm, listTerms } from '../models/terms.js';
import { every, first, hasClass, isTag, textOf, tidy } from './convert.js';
import { readPolicyText } from './policyText.js';

const { getChildren, getAttributeValue: attr, textContent } = DomUtils;

const TERMS = {
  // The headings of the live site's index
  'policy-areas': [
    'Academics and Research',
    'Finance and Operations',
    'Risk Management',
    'University Community Policies',
  ],
  // The filters beside it
  'policy-categories': [
    'Accommodations',
    'Ethics',
    'Faculty Handbook Chapter 3',
    'Finance and Business',
    'Health and Safety',
    'Research',
    'Student Handbook',
    'Working With and Protecting Minors',
  ],
};

/**
 * Adds the terms to each of these taxonomies that has none yet, so that one that
 * was renamed or deleted in the editor doesn't come back.
 * @returns {number} how many were added
 */
export function addPolicyTerms() {
  let added = 0;
  for (const [taxonomy, names] of Object.entries(TERMS)) {
    if (listTerms(taxonomy).length) continue;
    for (const name of names) createTerm(taxonomy, { name });
    added += names.length;
  }
  return added;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "Nov. 12, 2025" -> { date: "2025-11-12" }, "March 2026" -> the first, with monthOnly */
export function readDate(text) {
  const [, name, day, year] = text.match(/([a-z]{3})[a-z]*\.?\s+(?:(\d{1,2}),?\s+)?(\d{4})/i) || [];
  const month = MONTHS.indexOf(name?.toLowerCase()) + 1;
  if (!month) throw new Error(`Not a date: ${text}`);
  const two = (n) => String(n).padStart(2, '0');
  return { date: `${year}-${two(month)}-${two(day || 1)}`, monthOnly: !day };
}

/** The addresses of links on a page, as linkTo gives them. */
const resolver = (url, linkTo) => (href) => {
  try {
    return linkTo(new URL(href, url).href);
  } catch {
    return null; // not an address
  }
};

/**
 * @typedef {Object} Office
 * @property {string} name
 * @property {string} url
 * @property {string} location
 * @property {string} email
 * @property {string} phone
 */

/**
 * The page of one policy.
 * @param {string} html
 * @param {string} url
 * @param {(url: string) => string} linkTo - The address to use here for one there
 * @returns {{ title: string, summary: string, effectiveDate: string, revisedDate: string,
 *   monthOnly: boolean, offices: Office[], buttons: { label: string, url: string }[],
 *   blocks: [string, Object][] }}
 */
export function readPolicy(html, url, linkTo) {
  const doc = parseDocument(html);
  const href = resolver(url, linkTo);
  const main = first(doc, (n) => isTag(n, 'main'));
  const about = first(doc, (n) => hasClass(n, 'policy-sidebar'));

  // The dates are the first paragraph of the text. They get fields of their own.
  const dates = first(main, (n) => isTag(n, 'p') && /^Effective Date:/.test(textOf(n)));
  const [, effective, revised] = textOf(dates).match(/^Effective Date:\s*(.*?)\s*Last Revision:\s*(.*)$/);
  DomUtils.removeElement(dates);
  const effectiveDate = readDate(effective);
  const revisedDate = readDate(revised);

  // The name of an office is in the element above its list of details.
  const offices = every(about, (n) => hasClass(n, 'policy-contact')).map((list) => {
    let above = list.prev;
    while (above && !isTag(above, 'div')) above = above.prev;
    const link = first(above, (n) => isTag(n, 'a'));
    const detail = (label) => {
      const item = getChildren(list).find((n) => isTag(n, 'li') && textOf(n).startsWith(`${label}:`));
      return item ? textOf(item).slice(label.length + 1).trim() : '';
    };
    return {
      name: textOf(above),
      url: link ? href(attr(link, 'href')) : '',
      location: detail('Location'),
      email: detail('Email'),
      phone: detail('Phone'),
    };
  });

  const buttons = getChildren(about.parent)
    .filter((n) => isTag(n, 'a') && hasClass(n, 'btn'))
    .map((n) => ({ label: textOf(n), url: href(attr(n, 'href')) }));
  const description = first(doc, (n) => isTag(n, 'meta') && attr(n, 'name') === 'description');

  return {
    title: textOf(first(main, (n) => isTag(n, 'h1'))),
    summary: description ? tidy(attr(description, 'content') || '') : '',
    effectiveDate: effectiveDate.date,
    revisedDate: revisedDate.date,
    monthOnly: effectiveDate.monthOnly || revisedDate.monthOnly,
    offices,
    buttons,
    blocks: readPolicyText(
      getChildren(main).filter((n) => !isTag(n, 'h1')),
      href,
    ),
  };
}

/**
 * A page that lists the policies, by category or alphabetically.
 * @param {string} html
 * @param {string} url
 * @param {(url: string) => string} linkTo
 * @returns {{ title: string, band: Object, photo: { url: string, alt: string }|null,
 *   cards: { url: string, title: string, area: string, categories: string[], words: string }[] }}
 *   `title`: its name in the browser's tab. `band`: the fields of an intro-band, without
 *   its image, which is `photo`. `area`: the heading the policy is below
 */
export function readPolicyIndex(html, url, linkTo) {
  const doc = parseDocument(html);
  const href = resolver(url, linkTo);
  const main = first(doc, (n) => isTag(n, 'main'));
  const top = first(main, (n) => hasClass(n, 'block'));
  const form = first(top, (n) => isTag(n, 'form'));
  const input = first(form, (n) => isTag(n, 'input'));
  const picture = (attr(top, 'style') || '').match(/url\(['"]?([^'")]+)/)?.[1];
  const text = (nodes) => readPolicyText(nodes, href).map(([, { body }]) => body).join('');
  const accordions = every(top, (n) => hasClass(n, 'accordion-item') && isTag(n, 'div'));
  const intro = first(top, (n) => hasClass(n, 'hold-accordion'));

  const cards = every(main, (n) => hasClass(n, 'filter-card')).map((card) => {
    const title = textOf(first(card, (n) => hasClass(n, 'filter-card-link')));
    const categories = every(card, (n) => hasClass(n, 'filter-card-tag')).map(textOf);
    let group = card.parent;
    while (!hasClass(group, 'filter-group')) group = group.parent;
    return {
      url: new URL(attr(card, 'href'), url).href,
      title,
      area: textOf(first(group, (n) => hasClass(n, 'filter-group-title'))),
      categories,
      words: tidy(attr(card, 'data-keywords') || ''),
    };
  });

  return {
    title: tidy(textContent(first(doc, (n) => isTag(n, 'title')))).split(' - ')[0],
    band: {
      heading: { text: textOf(first(top, (n) => isTag(n, 'h1'))), level: 'h1' },
      searchUrl: href(attr(form, 'action')),
      searchLabel: attr(input, 'placeholder'),
      text: text(getChildren(intro).filter((n) => isTag(n, 'p'))),
      items: accordions.map((item) => {
        const heading = first(item, (n) => isTag(n, 'h2'));
        const body = first(item, (n) => hasClass(n, 'collapse'));
        return { heading: { text: textOf(heading), level: 'h2' }, body: text(getChildren(body)) };
      }),
    },
    photo: picture ? { url: new URL(picture, url).href, alt: '' } : null,
    cards,
  };
}

/**
 * The words that a card can also be found by: what is left of the live site's list
 * of them without the titles and categories, which are searched here anyway.
 * @param {string} words
 * @param {string[]} known
 */
export function extraKeywords(words, known) {
  const rest = ['policy sidebar & filter card config', ...known]
    .map((part) => part.toLowerCase())
    .sort((a, b) => b.length - a.length)
    .reduce((text, part) => text.replace(part, ' '), words.toLowerCase());
  return tidy(rest);
}

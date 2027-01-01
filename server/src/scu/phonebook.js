// server/src/scu/phonebook.js
// The live site fills its directories from the phonebook by script. Here they are links
// to the departments in the phonebook, which has the people and their contact details.
// The profiles of faculty get their phone and office from it, as visitors see them there.

import { escape, tidy } from './convert.js';

const PHONEBOOK = 'https://www.scu.edu/apps/phonebook';
/** The place of a department's people on a page */
const PLACE = /<div class="pb_display(\d+)"[^>]*><\/div>/g;
/** The script that fills it, which has the department's number */
const LOADER = /endpoint:\s*"org",\s*args:\s*\["(\d+)"[^\]]*\](?:(?!endpoint:)[\s\S])*?"pb_display(\d+)"/g;

async function nameOf(org) {
  const res = await fetch(`${PHONEBOOK}/ws/public/org/${org}`);
  if (!res.ok) throw new Error(`Phonebook ${res.status}: department ${org}`);
  return tidy((await res.json()).results.org.name);
}

/**
 * What the phonebook shows everyone about a person; their email is only for those who log in.
 * @param {string} id - Such as "KLeuner"
 * @returns {Promise<{ phone?: string, office?: string }>} Empty for someone who isn't in it
 */
export async function contactOf(id, load = fetch) {
  const res = await load(`${PHONEBOOK}/ws/public/search/?q==${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`Phonebook ${res.status}: ${id}`);
  const [position] = (await res.json()).results.person?.positions || [];
  return {
    ...(position?.posphone && { phone: position.posphone }),
    ...(position?.locstring && { office: tidy(position.locstring).replace(/^,\s*|,\s*$/g, '') }),
  };
}

/**
 * The HTML of a page with all its directories as one list, where the first one is.
 * @param {string|null} html - Null for a page that doesn't exist, which stays so
 * @param {(org: string) => Promise<string>} [getName] - Finds a department's name
 */
export async function withPhonebookLinks(html, getName = nameOf) {
  if (!html) return html;
  const orgs = new Map([...html.matchAll(LOADER)].map(([, org, place]) => [place, org]));
  const places = [...html.matchAll(PLACE)].filter(([, place]) => orgs.has(place));
  if (!places.length) return html;
  const links = await Promise.all(
    places.map(async ([, place]) => {
      const org = orgs.get(place);
      return `<li><a href="${PHONEBOOK}/org/${org}">${escape(await getName(org))}</a></li>`;
    }),
  );
  const list = `<p>Names and contact details are in the phonebook:</p><ul${links.length > 3 ? ' class="phonebook-list"' : ''}>${links.join('')}</ul>`;
  let isFirst = true;
  return html.replace(PLACE, (div, place) => {
    if (!orgs.has(place)) return div;
    const text = isFirst ? list : '';
    isFirst = false;
    return text;
  });
}

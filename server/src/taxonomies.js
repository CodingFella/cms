// server/src/taxonomies.js
// Which taxonomies there are. They are in a file and not in the database because
// templates and schemas refer to them by name. Their terms are content, see
// models/terms.js.

import fs from 'fs';

/**
 * @typedef {Object} Taxonomy
 * @property {string} name
 * @property {string} label - Plural
 * @property {string} singular
 * @property {string} [description]
 * @property {boolean} hierarchical - Whether terms can be below other terms
 * @property {boolean} [linked] - Whether its terms can have a page that their name links to
 * @property {boolean} [contact] - Whether its terms can have a link, place, email
 *   address and phone number, such as those of an office
 * @property {'contributor'|'editor'} addRole - The lowest role that can add
 *   terms. Changing, merging and deleting them always takes an editor
 */

const FILE = new URL('../../taxonomies.json', import.meta.url);

/** @type {Map<string, Taxonomy>} */
const taxonomies = new Map(
  Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf-8'))).map(([name, taxonomy]) => [
    name,
    { name, ...taxonomy },
  ]),
);

/** @returns {Taxonomy|undefined} */
export const getTaxonomy = (name) => taxonomies.get(name);

/** @returns {Taxonomy[]} */
export const listTaxonomies = () => [...taxonomies.values()];

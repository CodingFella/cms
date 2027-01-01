// server/src/import-programs.js
// Copies the majors and minors of the College of Arts and Sciences from the live scu.edu
// into the local database, and shows them in a list on their page instead of in cards.
//
//   node server/src/import-programs.js [--replace]
//   node server/src/import-programs.js --departments   # only the departments of all schools
//   CMS_DB=copy.db node server/src/import-programs.js   # to try it on a copy
//
// Run it after import-scu.js has made that page. Running it again updates the programs
// that have changed on the live site. What was edited or deleted here is left alone,
// unless --replace is given.
//
// The text comes from the live site each time and isn't in git, because this repo is public.

import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, transaction } from './db/index.js';
import { saveRecord } from './import/records.js';
import { approveEntry, createEntry, getDraftByPath, getEntry, updateEntry } from './models/entries.js';
import { createTerm, listTerms } from './models/terms.js';
import { convertPage } from './scu/convert.js';
import { addDepartments } from './scu/departments.js';
import { fetchPage } from './scu/pages.js';
import { isProgramCards, linksBelow, readPrograms } from './scu/programs.js';
import { importPhoto, linkerTo, LIVE, localPath } from './scu/site.js';
import { loadAllTypes } from './types/loader.js';
import { getTypeById } from './types/registry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const COLLEGE = { name: 'College of Arts and Sciences', path: '/cas' };
const PROGRAMS = `${LIVE}/cas/academics/undergraduate-majors-and-minors/`;
const DEPARTMENTS = `${LIVE}/cas/academics/departments-and-programs/`;
const LIST = { style: 'list', columns: '2', descriptions: 'none', filters: true };

async function load(url) {
  const html = await fetchPage(url);
  if (!html) throw new Error(`There is no page at ${url}`);
  return convertPage(html, url, linkerTo(new Set())).blocks;
}

/** Adds the departments that aren't there yet, below their college. Those that are stay as they are. */
function addOwnDepartments(departments) {
  const find = (name) => listTerms('departments').find((term) => term.name.toLowerCase() === name.toLowerCase());
  const college =
    find(COLLEGE.name) ||
    createTerm('departments', { name: COLLEGE.name, pageId: getDraftByPath(COLLEGE.path)?.id });
  for (const { name, url, description } of departments) {
    if (find(name)) continue;
    // Economics is part of the business school, which addDepartments puts it below.
    const parentId = new URL(url, LIVE).pathname.startsWith('/business/') ? undefined : college.id;
    const page = url.startsWith('/') && getDraftByPath(url);
    createTerm('departments', { name, description, parentId, ...(page ? { pageId: page.id } : { url }) });
  }
}

/** Puts a list of the programs where their cards are; whether there were any. */
function replaceCards(page) {
  const isCards = ({ row }) =>
    row.some(({ blockId }) => {
      const { content_type_id: type, fields } = getEntry(blockId);
      return isProgramCards([getTypeById(type).name, fields]);
    });
  const at = page.fields.body.findIndex(isCards);
  if (at < 0) return false;
  const fields = { ...LIST, section: page.id };
  const list = createEntry({ contentType: 'program-list', fields, parentId: page.id });
  const body = page.fields.body.filter((row) => !isCards(row));
  body.splice(at, 0, { row: [{ blockId: list.id, span: 12 }] });
  updateEntry(page.id, { fields: { ...page.fields, body } });
  approveEntry(page.id);
  return true;
}

async function importPrograms({ replace }) {
  const at = localPath(PROGRAMS);
  const page = getDraftByPath(at);
  if (!page) throw new Error(`There is no page at ${at} here. Run import-scu.js first`);
  if (page.unpublished_changes && !replace) {
    throw new Error(`${at} has unpublished changes; add --replace to publish them too`);
  }

  const [blocks, index] = await Promise.all([load(PROGRAMS), load(DEPARTMENTS)]);
  const cards = blocks.filter(isProgramCards).flatMap(([, { items }]) => items);
  const departments = linksBelow(index, 'Academic Departments &amp; Programs');
  if (!cards.length || !departments.length) throw new Error('The live pages have changed; see scu/programs.js');
  const found = readPrograms(cards, departments);
  const records = [];
  for (const { name, slug, offeredAs, department, url, photo, summary } of found.programs) {
    const image = photo && (await importPhoto(photo));
    records.push({
      source: `${PROGRAMS}#${slug}`,
      collection: 'program',
      path: `${at}/${slug}`,
      fields: { title: name, offeredAs, link: url, ...(image && { image }), summary },
      terms: { departments: department ? [department] : [] },
    });
  }

  // All or nothing: a failed import leaves the site as it was.
  const { outcomes, hasList } = transaction(() => {
    addOwnDepartments(found.departments);
    addDepartments();
    const saved = records.map((record) => ({ record, ...saveRecord(record, { replace }) }));
    const invalid = saved.find(({ action }) => action === 'invalid');
    if (invalid) throw new Error(`${invalid.record.path} can't be saved: ${invalid.note}`);
    return { outcomes: saved, hasList: replaceCards(page) };
  })();
  for (const { record, action, note } of outcomes) {
    console.log(`  ${action.padEnd(9)} ${record.fields.title}${note ? `: ${note}` : ''}`);
  }
  console.log(`${outcomes.length} programs of ${found.departments.length} departments.`);
  if (hasList) console.log(`${at} shows them in a list now.`);
}

async function main() {
  initDatabase(process.env.CMS_DB || path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
  if (process.argv.includes('--departments')) {
    const changed = transaction(addDepartments)();
    console.log(changed.length ? `Added or moved: ${changed.join('; ')}` : 'All departments are here already.');
    return;
  }
  await importPrograms({ replace: process.argv.includes('--replace') });
}

main().catch((err) => {
  console.error('Import failed:', err.message, err.fieldErrors || '');
  process.exit(1);
});

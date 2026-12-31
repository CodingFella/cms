// server/src/import-policies.js
// Copies the university's policies from the live scu.edu into the local database:
// the pages that list them, a page about them, and each policy.
//
//   node server/src/import-policies.js [--replace]
//   CMS_DB=copy.db node server/src/import-policies.js   # to try it on a copy
//
// Running it again updates the policies that have changed on the live site. What was
// edited or deleted here is left alone, and so are the other pages, unless --replace
// is given.
//
// The text comes from the live site each time and isn't in git, because this repo is
// public. It never writes to the live site.

import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, transaction } from './db/index.js';
import { saveRecord } from './import/records.js';
import { getDraftByPath } from './models/entries.js';
import { createTerm, listTerms } from './models/terms.js';
import { convertPage } from './scu/convert.js';
import { departmentLayout } from './scu/layouts.js';
import { fetchPage, relink, saveDepartment, savePage } from './scu/pages.js';
import { addPolicyTerms, extraKeywords, readPolicy, readPolicyIndex } from './scu/policies.js';
import { importPhoto, linkerTo, LIVE, localPath } from './scu/site.js';
import { headingSlug } from './pipeline/headingIds.js';
import { loadAllTypes } from './types/loader.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const ROOT = `${LIVE}/university-policies/`;
const ALPHABETICAL = `${ROOT}alphabetical/`;
const ABOUT = `${ROOT}about/`;

async function load(url) {
  const html = await fetchPage(url);
  if (!html) throw new Error(`There is no page at ${url}`);
  return html;
}

/** The most common of some values; the first of those if several are. */
const mostCommon = (values) =>
  [...Map.groupBy(values, (value) => value).values()].sort((a, b) => b.length - a.length)[0][0];

/**
 * One office for each name. The live site has their details on every policy, and not
 * always the same ones: then most of its pages decide.
 */
function mergeOffices(all) {
  return [...Map.groupBy(all, ({ name }) => name)].map(([name, same]) => {
    const office = { name };
    for (const key of ['url', 'location', 'email', 'phone']) {
      const values = same.map((one) => one[key]).filter(Boolean);
      office[key] = values.length ? mostCommon(values) : '';
      if (new Set(values).size > 1) {
        console.warn(`${name} has several addresses there: ${[...new Set(values)].join(', ')}. Took ${office[key]}`);
      }
    }
    return office;
  });
}

/** Adds the offices that aren't among the departments yet. Those that are stay as they are. */
function addOffices(offices) {
  const known = new Set(listTerms('departments').map(({ name }) => name.toLowerCase()));
  for (const office of offices) {
    if (!known.has(office.name.toLowerCase())) createTerm('departments', office);
  }
}

/** A policy as a record to import. `card`: how the index shows it */
function toRecord(policy, card) {
  const { title, summary, offices, buttons, blocks, ...dates } = policy;
  const { title: listTitle, area, categories, words } = card;
  const at = localPath(card.url);
  return {
    source: card.url,
    collection: 'policy',
    path: at,
    fields: {
      title,
      ...dates,
      listTitle: listTitle === title ? '' : listTitle,
      keywords: extraKeywords(words, [title, listTitle, ...categories]),
      // Most only repeat the title there.
      summary: /[.!?]$/.test(summary) ? summary : '',
      ...(buttons.length && { sidebarType: 'content' }),
    },
    terms: {
      areas: [area],
      categories,
      departments: offices.map(({ name }) => name),
    },
    blocks,
    ...(buttons.length && {
      sidebar: [
        ['buttons', { columns: '1', items: buttons.map((button) => ({ ...button, style: 'tertiary' })) }],
      ],
    }),
  };
}

async function importPolicies({ replace }) {
  if (!getDraftByPath('/home')) throw new Error('Run seed-scu.js first');

  const [indexHtml, alphabeticalHtml, aboutHtml] = await Promise.all(
    [ROOT, ALPHABETICAL, ABOUT].map(load),
  );
  const urls = readPolicyIndex(indexHtml, ROOT, (url) => url).cards.map(({ url }) => url);
  const linkTo = linkerTo(new Set([ROOT, ALPHABETICAL, ABOUT, ...urls].map(localPath)));
  const index = readPolicyIndex(indexHtml, ROOT, linkTo);
  const alphabetical = readPolicyIndex(alphabeticalHtml, ALPHABETICAL, linkTo);
  const main = convertPage(indexHtml, ROOT, linkTo);
  const about = convertPage(aboutHtml, ABOUT, linkTo);
  const policies = await Promise.all(
    index.cards.map(async (card) => ({ card, policy: readPolicy(await load(card.url), card.url, linkTo) })),
  );

  const image = index.photo && (await importPhoto(index.photo));
  const bandOf = ({ band }) => ['intro-band', { ...band, ...(image && { image }) }];
  const wide = { sidebarType: 'none', breadcrumbs: false };
  const pages = [
    {
      url: ROOT,
      title: main.department.name,
      ...wide,
      sectionMenu: true,
      blocks: [
        bandOf(index),
        ['policy-list', { groupBy: 'area', filters: true, style: 'cards' }],
        // What the live site has below the list
        ...main.blocks.filter(([type]) => type === 'cards').map(([type, fields]) => [type, fields, 'light']),
      ],
    },
    {
      url: ALPHABETICAL,
      title: alphabetical.title,
      ...wide,
      blocks: [bandOf(alphabetical), ['policy-list', { groupBy: 'letter', filters: true, style: 'cards' }]],
    },
    // Its text keeps the width that it has beside a sidebar, though there is none.
    { url: ABOUT, title: about.title, sidebarType: 'content', breadcrumbs: true, blocks: about.blocks },
  ].map((page) => ({ ...page, at: localPath(page.url) }));

  // All or nothing: a failed import leaves the site as it was.
  const { outcomes, count } = transaction(() => {
    addPolicyTerms();
    addOffices(mergeOffices(policies.flatMap(({ policy }) => policy.offices)));

    const outcomes = [];
    for (const { at, ...page } of pages) {
      const isThere = !!getDraftByPath(at);
      if (!isThere || replace) savePage({ ...page, layout: page.sectionMenu ? departmentLayout().id : '' });
      outcomes.push([at, isThere ? (replace ? 'replaced' : 'kept') : 'created']);
    }
    for (const { card, policy } of policies) {
      const { action, note } = saveRecord(toRecord(policy, card), { replace });
      if (action === 'invalid') throw new Error(`${card.url}: ${note}`);
      outcomes.push([localPath(card.url), note ? `${action}: ${note}` : action]);
    }
    if (outcomes[0][1] !== 'kept') {
      // Its menu names parts of pages by ids that only the live site has.
      const governance = headingLink(about, /Governance/, ABOUT);
      const menu = main.department.menu.map((item) => {
        const [to, part] = item.url.split('#');
        return { ...item, url: part && to === localPath(ABOUT) ? governance : to };
      });
      saveDepartment(localPath(ROOT), { ...main.department, menu });
    }
    return { outcomes, count: relink(linkTo) };
  })();

  outcomes.forEach(([at, what]) => console.log(`  ${what.padEnd(10)}${at}`));
  console.log(`${count} blocks elsewhere now link to them.`);
}

/** The address of a heading on a page, from the text of that page. */
function headingLink({ blocks }, words, url) {
  const headings = blocks.flatMap(([, { body = '' }]) => [...body.matchAll(/<h2>(.*?)<\/h2>/g)]);
  const heading = headings.find(([, text]) => words.test(text));
  return localPath(url) + (heading ? `#${headingSlug(heading[1])}` : '');
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--replace')) {
    throw new Error('Usage: node server/src/import-policies.js [--replace]');
  }
  initDatabase(process.env.CMS_DB || path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
  await importPolicies({ replace: args.includes('--replace') });
}

main().catch((err) => {
  console.error('Import failed:', err.message, err.fieldErrors || '');
  process.exit(1);
});

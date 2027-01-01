// server/src/import-t4.js
// Copies the stories and profiles of a section in Santa Clara's T4 into the local
// database, as stories and people with their topics, departments and tags.
//
//   T4_TOKEN=... node server/src/import-t4.js --section 13104 --url /academics/stories/
//     [--limit 20] [--dry-run] [--replace]
//
// --url      The section's address on the live site
// --limit    Only the first so many
// --dry-run  Says what would happen, and changes nothing
// --replace  Overwrites what was edited or deleted here, and pages at the same URL
//
// Only reads from T4 (see import/t4Client.js). Running it again updates what has
// changed there. The text of a story comes from its page on the live site, where
// T4 has filled in all links and photos. None of it is in git, because this repo
// is public.

import path from 'path';
import { fileURLToPath } from 'url';
import { parseArgs } from 'util';
import { initDatabase } from './db/index.js';
import { dryRun, planRecord, saveRecord, termNames } from './import/records.js';
import { createT4Client, elementsOf, mapSome, plainText } from './import/t4Client.js';
import { importPhoto, LIVE, linkerTo, localPath, normalize, withImages } from './scu/site.js';
import { addressesOf, SkipError, toPerson, toStory, TYPES } from './scu/t4Map.js';
import { loadAllTypes } from './types/loader.js';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const T4 = 'https://t4.scu.edu/terminalfour/rs/';
const USAGE =
  'Usage: T4_TOKEN=... node server/src/import-t4.js --section 13104 --url /academics/stories/ [--limit 20] [--dry-run] [--replace]';

/** @returns {Promise<{ url: string, html: string }|null>} The first of some addresses with a page */
async function findPage(urls) {
  for (const address of urls) {
    const url = normalize(address);
    if (!url.startsWith(`${LIVE}/`)) continue;
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    const isPage = res.ok && res.headers.get('content-type')?.includes('text/html');
    // A story that is gone can lead to the page of its section.
    if (isPage && normalize(res.url) === url) return { url, html: await res.text() };
  }
  return null;
}

/** All stories and profiles of a section as records, and what was left out. */
async function readSection(t4, { section, url, limit }) {
  const sections = await t4.walk(section, url);
  for (const place of sections) {
    // Most people have a section of their own, which is their page.
    const people = place.items.filter(({ typeId }) => TYPES[typeId] === 'person');
    place.isProfile = !!place.parent && people.length === 1;
  }
  const found = sections.flatMap((place) =>
    place.items
      .filter(({ typeId }) => TYPES[typeId])
      .map(({ id, typeId }) => ({ id, place, collection: TYPES[typeId] })),
  );
  console.log(`Stories and profiles: ${found.length}. Sections: ${sections.length}.`);
  const wanted = found.slice(0, limit);
  const skipped = [];

  let done = 0;
  const read = await mapSome(wanted, async ({ id, place, collection }) => {
    const item = await t4.content(place.id, id);
    if (++done % 100 === 0) console.log(`  read ${done} of ${wanted.length}`);
    if (!item) {
      skipped.push({ name: `item ${id}`, why: 'T4 has no English version' });
      return null;
    }
    const page = await findPage(addressesOf(collection, elementsOf(item), place, LIVE));
    return { id, place, collection, item, page };
  });

  const items = read.filter(Boolean);
  const local = new Set(items.filter(({ item, page }) => page && item.status === 0).map(({ page }) => localPath(page.url)));
  const linkTo = linkerTo(local);
  const records = [];
  const seen = new Set();
  for (const { id, place, collection, item, page } of items) {
    try {
      const { photo, notes, unknown, ...rest } = await (collection === 'story' ? toStory : toPerson)(item, {
        t4,
        page,
        linkTo,
      });
      const address = page?.url || addressesOf(collection, elementsOf(item), place, LIVE).at(-1);
      const at = localPath(address);
      // The same item can be in several sections.
      if (seen.has(`${id}`)) continue;
      seen.add(`${id}`);
      const above = place.isProfile ? place.parent : place;
      records.push({
        record: {
          source: `t4:${id}`,
          collection,
          path: at,
          ...(above && { sectionTitle: above.name }),
          ...rest,
        },
        photo,
        notes: photo || collection === 'story' ? notes : [...notes, 'has no photo'],
        unknown,
      });
    } catch (err) {
      if (!(err instanceof SkipError)) throw err;
      skipped.push({ name: plainText(item.name) || `item ${id}`, why: err.message });
    }
  }
  return { records, skipped, example: items[0]?.item };
}

/** Adds the photos of a record to its fields and blocks. */
async function withPhotos(record, photo) {
  const options = { byName: false };
  const blocks = [];
  for (const block of record.blocks) blocks.push(await withImages(block, options));
  const image = photo && (await importPhoto(photo, options));
  return {
    ...record,
    fields: { ...record.fields, ...(image && { image }) },
    blocks: blocks.filter(Boolean),
  };
}

/** A record as a dry run saves it, which fetches no photos. */
const withoutPhotos = (record) => ({
  ...record,
  blocks: record.blocks
    .filter(([type]) => !['image', 'photo-grid', 'carousel', 'split-display'].includes(type)) // they need theirs
    .map(([type, { items, ...fields }]) => [
      type,
      { ...fields, ...(items && { items: items.map(({ photo: _photo, ...item }) => item) }) },
    ]),
});

const SAVED = ['created', 'updated', 'merged'];

const REASONS = {
  unchanged: 'the same as last time',
  edited: 'edited here since (--replace overwrites it)',
  deleted: 'deleted here (--replace brings it back)',
};

function report(results, skipped, newTerms) {
  const count = {};
  for (const { record, notes, outcome } of results) {
    count[outcome.action] = (count[outcome.action] || 0) + 1;
    const why = outcome.note || REASONS[outcome.action];
    if (outcome.action !== 'unchanged') {
      console.log(`  ${outcome.action.padEnd(9)} ${record.path}${why ? `: ${why}` : ''}`);
    }
    if (SAVED.includes(outcome.action)) notes.forEach((note) => console.log(`              ${note}`));
  }
  skipped.forEach(({ name, why }) => console.log(`  skipped   "${name}": ${why}`));
  if (newTerms.length) console.log(`New terms:\n${newTerms.map((name) => `  ${name}`).join('\n')}`);
  const fields = {};
  for (const name of results.flatMap(({ unknown }) => unknown)) fields[name] = (fields[name] || 0) + 1;
  if (Object.keys(fields).length) {
    console.log('Filled in T4, but not imported:');
    Object.entries(fields).forEach(([name, n]) => console.log(`  ${name} (${n})`));
  }
  const totals = Object.entries(count).map(([action, n]) => `${n} ${action}`);
  if (skipped.length) totals.push(`${skipped.length} skipped`);
  console.log(totals.join(', ') || 'Nothing to import');
}

/** Shows the first item as T4 has it and as it would be saved, to compare them. */
function showExample(item, records) {
  if (!item) return;
  const show = (name, value) => {
    const text = (typeof value === 'string' ? value : JSON.stringify(value) || '').replace(/\s+/g, ' ');
    if (text && text !== '[]' && text !== 'null') {
      console.log(`  ${name} = ${text.slice(0, 100)}${text.length > 100 ? '...' : ''}`);
    }
  };
  console.log(`\nItem ${item.id} as T4 has it:`);
  Object.entries(item.elements || {}).forEach(([name, value]) => show(name, value));
  const found = records.find(({ record }) => record.source === `t4:${item.id}`);
  if (!found) return;
  const { record, photo } = found;
  console.log(`\nAnd as it would be saved, at ${record.path}:`);
  Object.entries({ ...record.fields, photo, ...record.terms, text: record.blocks }).forEach(
    ([name, value]) => show(name, value),
  );
}

async function main() {
  const { values } = parseArgs({
    options: {
      section: { type: 'string' },
      url: { type: 'string' },
      limit: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      replace: { type: 'boolean', default: false },
    },
  });
  const section = Number(values.section);
  const limit = values.limit === undefined ? Infinity : Number(values.limit);
  if (!Number.isInteger(section) || !/^\/(.+\/)?$/.test(values.url || '') || !(limit > 0)) {
    throw new Error(USAGE);
  }
  const token = process.env.T4_TOKEN;
  if (!token) throw new Error(`T4_TOKEN is not set. ${USAGE}`);

  initDatabase(path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  const t4 = createT4Client({ baseUrl: T4, token });
  const { records, skipped, example } = await readSection(t4, { section, url: values.url, limit });

  const { replace } = values;
  const before = termNames();
  const newTerms = () => [...termNames()].filter((name) => !before.has(name)).sort();
  if (values['dry-run']) {
    const { results, added } = dryRun(() => ({
      results: records.map(({ record, notes, unknown }) => ({
        record,
        notes,
        unknown,
        outcome: saveRecord(withoutPhotos(record), { replace }, record),
      })),
      added: newTerms(),
    }));
    report(results, skipped, added);
    showExample(example, records);
    console.log('\nThis was a dry run: nothing was changed.');
    return;
  }

  const results = [];
  for (const { record, photo, notes, unknown } of records) {
    // The record is recognized by how it was read, so photos can come after.
    let outcome = planRecord(record, { replace });
    if (SAVED.includes(outcome.action)) {
      outcome = saveRecord(await withPhotos(record, photo), { replace }, record);
    }
    results.push({ record, notes, unknown, outcome });
  }
  report(results, skipped, newTerms());
}

main().catch((err) => {
  console.error('Import failed:', err.message);
  process.exit(1);
});

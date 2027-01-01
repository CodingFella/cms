// server/src/import/__tests__/records.test.js

import path from 'path';
import { fileURLToPath } from 'url';
import { beforeAll, describe, expect, it } from 'vitest';
import { get, initDatabase, run } from '../../db/index.js';
import {
  approveEntry,
  createEntry,
  deleteEntry,
  getDraftByPath,
  getEntry,
  getEntryByPath,
  updateEntry,
} from '../../models/entries.js';
import { getTerm } from '../../models/terms.js';
import { loadAllTypes } from '../../types/loader.js';
import { dryRun, keepImported, saveRecord } from '../records.js';

beforeAll(async () => {
  initDatabase(':memory:');
  const here = path.dirname(fileURLToPath(import.meta.url));
  await loadAllTypes(path.resolve(here, '../../../../content-types'));
});

const story = (id, extra = {}) => ({
  source: `t4:${id}`,
  collection: 'story',
  path: `/news/story-${id}`,
  sectionTitle: 'All news',
  fields: { title: `Story ${id}`, publishDate: '2026-01-02', ...extra },
  terms: { topics: ['Ethics'], tags: ['robots'] },
  blocks: [['rich-text-section', { body: '<p>Hello</p>' }]],
});
const names = (ids) => ids.map((id) => getTerm(id).name);

describe('importing a story', () => {
  it('makes it, its terms and the section above it, all live', () => {
    const { action, entryId } = saveRecord(story(1));
    expect(action).toBe('created');
    const live = getEntryByPath('/news/story-1');
    expect(live.id).toBe(entryId);
    expect(names(live.fields.topics)).toEqual(['Ethics']);
    expect(live.unpublished_changes).toBe(false);
    const section = getEntryByPath('/news');
    expect(section.fields.title).toBe('All news');
    const blocks = section.fields.body.map(({ row }) => getEntry(row[0].blockId));
    expect(blocks.map(({ fields }) => fields.headline?.text)).toEqual(['All news', undefined]);
  });

  it('updates it only when it has changed, and uses the same terms', () => {
    expect(saveRecord(story(1)).action).toBe('unchanged');
    const { action, entryId } = saveRecord({ ...story(1, { title: 'New' }), terms: { topics: ['ethics'] } });
    expect(action).toBe('updated');
    expect(getEntryByPath('/news/story-1')).toMatchObject({ id: entryId, fields: { title: 'New' } });
    expect(get("SELECT count(*) AS n FROM terms WHERE name = 'Ethics' COLLATE NOCASE").n).toBe(1);
  });

  it('leaves alone what was edited, deleted or taken here, unless told to replace it', async () => {
    const { entryId } = saveRecord(story(2));
    await new Promise((resolve) => setTimeout(resolve, 5)); // a later save has a later time
    updateEntry(entryId, { fields: { ...getEntry(entryId).fields, title: 'Mine' } });
    const changed = story(2, { summary: 'Changed in T4' });
    expect(saveRecord(changed).action).toBe('edited');
    expect(saveRecord(changed, { replace: true }).action).toBe('updated');
    expect(getEntry(entryId).fields.title).toBe('Story 2');

    deleteEntry(entryId);
    expect(saveRecord(changed).action).toBe('deleted');
    expect(getDraftByPath('/news/story-2')).toBeNull();
    expect(saveRecord(changed, { replace: true }).action).toBe('created');

    const parent = getDraftByPath('/news').id;
    const page = createEntry({ contentType: 'page', fields: { title: 'Story 3', parent } });
    approveEntry(page.id);
    expect(saveRecord(story(3))).toMatchObject({ action: 'taken' });
    expect(saveRecord(story(3), { replace: true }).action).toBe('created');
    expect(getEntryByPath('/news/story-3').collection).toBe('story');
  });

  it('says what is wrong with one and goes on, and changes nothing in a dry run', () => {
    const bad = saveRecord(story(4, { externalUrl: 'nope' }));
    expect(bad).toMatchObject({ action: 'invalid' });
    expect(bad.note).toContain('externalUrl');
    const { action } = dryRun(() => saveRecord({ ...story(5), path: '/other/five' }));
    expect(action).toBe('created');
    expect(getDraftByPath('/other')).toBeNull();
    expect(get("SELECT 1 FROM imports WHERE source = 't4:5'")).toBeUndefined();
  });
});

it('merges two profiles of the same person, and keeps both when either changes', () => {
  const person = (id, department, jobTitle) => ({
    source: `t4:${id}`,
    collection: 'person',
    path: `/${department.toLowerCase()}/ana-silva`,
    fields: { title: 'Ana Silva', jobTitle, phonebookId: 'p1', email: '', positions: [] },
    terms: { departments: [department], groups: ['Faculty'] },
    blocks: [],
  });
  const { entryId } = saveRecord(person(20, 'Law', 'Professor'));
  const law = { ...person(20, 'Law', 'Dean') };
  const ethics = person(21, 'Ethics', 'Fellow');
  ethics.fields.email = 'ana@example.edu';
  expect(saveRecord(ethics)).toMatchObject({ action: 'merged', entryId });
  for (const title of ['Professor', 'Dean']) {
    const { fields, path: at } = getEntry(entryId);
    expect(at).toBe('/law/ana-silva');
    expect(names(fields.departments)).toEqual(['Law', 'Ethics']);
    expect(fields).toMatchObject({
      jobTitle: title,
      positions: [{ title: 'Fellow', department: 'Ethics' }],
    });
    if (title === 'Professor') {
      expect(fields.email).toBe('ana@example.edu');
      expect(saveRecord(law).action).toBe('updated');
    }
  }
  expect(saveRecord(ethics).action).toBe('unchanged');
});

it('saves what goes beside the text', () => {
  const sidebar = [['rich-text-section', { body: '<p>Beside</p>' }]];
  const { entryId } = saveRecord({ ...story('aside', { sidebarType: 'content' }), sidebar });
  const { fields } = getEntryByPath('/news/story-aside');
  expect(fields.sidebar.map(({ row }) => getEntry(row[0].blockId).fields.body)).toEqual(['<p>Beside</p>']);
  expect(getEntry(fields.sidebar[0].row[0].blockId).parent_id).toBe(entryId);
});

it('still updates what only the import itself has changed', () => {
  const link = (id, title) => keepImported(id, () => {
    updateEntry(id, { fields: { ...getEntry(id).fields, title } });
    approveEntry(id);
  });
  const { entryId } = saveRecord(story(80));
  link(entryId, 'Linked');
  expect(saveRecord(story(80, { title: 'New' })).action).toBe('updated');
  // An edit by hand stays one.
  run("UPDATE imports SET saved_at = '2020-01-01T00:00:00.000Z' WHERE target_id = ?", [entryId]);
  link(entryId, 'Linked');
  expect(saveRecord(story(80, { title: 'Newer' })).action).toBe('edited');
});

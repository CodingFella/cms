// server/src/models/__tests__/terms.test.js

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { all, generateId, initDatabase, run } from '../../db/index.js';
import { register } from '../../types/registry.js';
import { approveEntry, createEntry, getApprovedFields, getEntry, updateEntry } from '../entries.js';
import {
  createTerm,
  deleteTerm,
  getTerm,
  listTerms,
  mergeTerm,
  termsFrom,
  updateTerm,
} from '../terms.js';

const TEST_DB = '../data/test-terms.db';
const removeDb = () =>
  ['', '-wal', '-shm'].forEach((end) => fs.rmSync(TEST_DB + end, { force: true }));

/** A type that isn't in content-types/, so that these tests don't depend on one. */
function addType(name, entryType, fields) {
  const id = generateId('ct');
  run('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)', [id, name, entryType]);
  register(name, { id, name, entryType, schema: { name, entryType, slug: { source: 'title' }, fields } });
}

const topics = { type: 'terms', taxonomy: 'topics' };
const termsOf = (id, live) =>
  all('SELECT term_id FROM entry_terms WHERE entry_id = ? AND live = ?', [id, live]).map((r) => r.term_id);
const errorsOf = (fn) => {
  try {
    fn();
  } catch (err) {
    return err.fieldErrors;
  }
  return null;
};

beforeAll(() => {
  removeDb();
  initDatabase(TEST_DB);
  addType('note', 'page', { title: { type: 'text' }, body: { type: 'composition' }, topics });
  addType('topic-box', 'block', { topics });
});
afterAll(removeDb);

let n = 0;
const note = (ids) =>
  createEntry({ contentType: 'note', fields: { title: `Note ${++n}`, topics: ids } });
const topic = (name, parentId) => createTerm('topics', { name: `${name} ${++n}`, parentId });

describe('terms', () => {
  it('makes a slug that no other term has, and refuses the same name twice in one place', () => {
    const science = createTerm('topics', { name: '  Computer   science ' });
    expect(science).toMatchObject({ name: 'Computer science', slug: 'computer-science' });
    expect(errorsOf(() => createTerm('topics', { name: 'computer SCIENCE' })).name).toMatch('already exists');
    expect(createTerm('topics', { name: 'Computer science', parentId: science.id }).slug).toBe('computer-science-2');
    expect(createTerm('tags', { name: 'Computer science' }).slug).toBe('computer-science');
    expect(errorsOf(() => createTerm('topics', { name: ' ' })).name).toBeTruthy();
  });

  it('nests terms, but never in a circle or in a flat taxonomy', () => {
    const top = topic('Ethics');
    const below = topic('AI ethics', top.id);
    const lowest = topic('Chatbots', below.id);
    expect(termsFrom([top.id]).sort()).toEqual([top.id, below.id, lowest.id].sort());
    expect(errorsOf(() => updateTerm(top.id, { parentId: lowest.id })).parentId).toMatch('below itself');
    const tag = createTerm('tags', { name: 'one' });
    expect(errorsOf(() => createTerm('tags', { name: 'two', parentId: tag.id })).parentId).toBeTruthy();
    expect(errorsOf(() => createTerm('topics', { name: 'x', parentId: tag.id })).parentId).toBeTruthy();
  });

  it('changes only what is given', () => {
    const top = topic('Law');
    const term = createTerm('topics', { name: `Tax ${++n}`, parentId: top.id, description: 'About tax' });
    expect(updateTerm(term.id, { name: 'Taxes' })).toMatchObject({
      name: 'Taxes',
      slug: 'taxes',
      parent_id: top.id,
      description: 'About tax',
    });
    expect(updateTerm(term.id, { parentId: null }).parent_id).toBeNull();
  });
});

describe('terms of entries', () => {
  it('keeps the live ones apart from the draft', () => {
    const [a, b] = [topic('A'), topic('B')];
    const entry = note([a.id]);
    expect([termsOf(entry.id, 0), termsOf(entry.id, 1)]).toEqual([[a.id], []]);
    approveEntry(entry.id);
    updateEntry(entry.id, { fields: { ...entry.fields, topics: [b.id] } });
    expect([termsOf(entry.id, 0), termsOf(entry.id, 1)]).toEqual([[b.id], [a.id]]);
    const uses = Object.fromEntries(listTerms('topics').map((t) => [t.id, t.uses]));
    expect([uses[a.id], uses[b.id]]).toEqual([1, 1]);
  });

  it('drops unknown terms, those of another taxonomy, and repeats', () => {
    const a = topic('A');
    const tag = createTerm('tags', { name: `tag ${++n}` });
    expect(note([a.id, 'term_gone', tag.id, a.id]).fields.topics).toEqual([a.id]);
  });
});

describe('mergeTerm', () => {
  it('moves the draft, the live version and the history, and changes no status', () => {
    const [a, b, c] = [topic('A'), topic('B'), topic('C')];
    const below = topic('Below A', a.id);
    const entry = note([a.id, c.id, b.id]);
    approveEntry(entry.id);

    expect(mergeTerm(a.id, b.id).id).toBe(b.id);
    const merged = getEntry(entry.id);
    expect(merged.fields.topics).toEqual([b.id, c.id]);
    expect(getApprovedFields(merged).topics).toEqual([b.id, c.id]);
    expect(merged.unpublished_changes).toBe(false);
    expect(termsOf(entry.id, 1).sort()).toEqual([b.id, c.id].sort());
    expect(getTerm(a.id)).toBeUndefined();
    expect(getTerm(below.id).parent_id).toBe(b.id);
  });

  it('works for a term above the one that stays', () => {
    const top = topic('Top');
    const middle = topic('Middle', top.id);
    const low = topic('Low', middle.id);
    mergeTerm(top.id, low.id);
    expect(getTerm(low.id).parent_id).toBeNull();
    expect(getTerm(middle.id).parent_id).toBe(low.id);
  });

  it('refuses the term itself and other taxonomies', () => {
    const a = topic('A');
    const tag = createTerm('tags', { name: `tag ${++n}` });
    expect(errorsOf(() => mergeTerm(a.id, a.id)).into).toBeTruthy();
    expect(errorsOf(() => mergeTerm(a.id, tag.id)).into).toBeTruthy();
  });
});

describe('deleteTerm', () => {
  let term;
  beforeEach(() => {
    term = topic('Unused');
  });

  it('deletes a term that nothing has', () => {
    deleteTerm(term.id);
    expect(getTerm(term.id)).toBeUndefined();
  });

  it('refuses one that an entry has, even if only on the live site', () => {
    const entry = note([term.id]);
    approveEntry(entry.id);
    updateEntry(entry.id, { fields: { ...entry.fields, topics: [] } });
    expect(() => deleteTerm(term.id)).toThrow('1 place uses this term');
  });

  it('refuses one with terms below it', () => {
    topic('Below', term.id);
    expect(() => deleteTerm(term.id)).toThrow('terms below');
  });

  it('counts a block only while it is on a page', () => {
    const page = note([]);
    const block = createEntry({ contentType: 'topic-box', fields: { topics: [term.id] }, parentId: page.id });
    updateEntry(page.id, { fields: { ...page.fields, body: [{ row: [{ blockId: block.id, span: 12 }] }] } });
    expect(() => deleteTerm(term.id)).toThrow('1 place uses');
    updateEntry(page.id, { fields: { ...page.fields, body: [] } });
    deleteTerm(term.id);
    expect(getTerm(term.id)).toBeUndefined();
  });
});

describe('the page of a term', () => {
  it('is kept for the taxonomies that link to it, and refused for others', () => {
    const page = note([]);
    const topic = createTerm('topics', { name: 'With a page', pageId: page.id });
    expect(getTerm(topic.id).page_id).toBe(page.id);
    updateTerm(topic.id, { pageId: null });
    expect(getTerm(topic.id).page_id).toBeNull();
    expect(() => createTerm('tags', { name: 'Never links', pageId: page.id })).toThrow();
  });
});

describe('contact details', () => {
  it('are kept for the taxonomies that have them, and checked', () => {
    const office = createTerm('departments', { name: 'Mail Room', email: 'mail@example.edu', phone: '555-0100' });
    expect(getTerm(office.id)).toMatchObject({ email: 'mail@example.edu', phone: '555-0100' });
    updateTerm(office.id, { url: '/mail-room' });
    expect(getTerm(office.id)).toMatchObject({ email: 'mail@example.edu', url: '/mail-room' });
    expect(() => updateTerm(office.id, { url: 'javascript:alert(1)' })).toThrow();
    expect(() => updateTerm(office.id, { email: 'not an address' })).toThrow();
    expect(() => createTerm('topics', { name: 'No mail', email: 'a@example.edu' })).toThrow();
  });
});

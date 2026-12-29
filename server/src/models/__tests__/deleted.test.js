// server/src/models/__tests__/deleted.test.js

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { initDatabase, run } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { approveEntry, createEntry, deleteEntry, getEntry, getEntryByPath, updateEntry } from '../entries.js';
import { listDeleted, restoreEntry } from '../deleted.js';

const TEST_DB = '../data/test-deleted.db';
const cleanUp = () =>
  ['', '-wal', '-shm'].forEach((end) => fs.rmSync(TEST_DB + end, { force: true }));

beforeAll(async () => {
  cleanUp();
  initDatabase(TEST_DB);
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
  // Deletes at different moments, however fast the tests run.
  let now = Date.now();
  vi.useFakeTimers({ toFake: ['Date'] });
  tick = () => vi.setSystemTime((now += 1000));
});
afterAll(() => {
  vi.useRealTimers();
  cleanUp();
});
let tick;
beforeEach(() => {
  run('PRAGMA foreign_keys = OFF');
  run('DELETE FROM revisions');
  run('DELETE FROM entries');
  run('PRAGMA foreign_keys = ON');
});

const add = (title, parent) =>
  createEntry({ contentType: 'page', fields: { title, ...(parent && { parent: parent.id }) } });
const publish = (title, parent) => approveEntry(add(title, parent).id);
const edit = (page, fields, slug) =>
  updateEntry(page.id, { fields: { ...getEntry(page.id).fields, ...fields }, slug });
const remove = (page) => {
  tick();
  deleteEntry(page.id);
};
const liveAt = (url) => getEntryByPath(url)?.id;

describe('restoring a page', () => {
  it('brings back what went with it as it was, and nothing deleted before', () => {
    const law = publish('Law');
    const staff = publish('Staff', law);
    const draft = add('Draft', staff);
    const old = publish('Old', law);
    const block = createEntry({ contentType: 'rich-text-section', fields: { body: '<p>Hi</p>' }, parentId: staff.id });
    const link = createEntry({ contentType: 'link', fields: { label: 'Link', url: '/x', parent: law.id } });
    edit(staff, { title: 'New staff' });
    remove(old);
    remove(law);

    expect(listDeleted()).toMatchObject([
      { id: law.id, title: 'Law', url: '/law', pages_below: 2, live: true, restore_first: null },
      { id: old.id, title: 'Old', pages_below: 0, restore_first: 'Law' },
    ]);
    expect(() => restoreEntry(old.id)).toThrow('"Law" above it was deleted too');
    expect(restoreEntry(law.id).id).toBe(law.id);

    for (const { id } of [staff, draft, block, link]) expect(getEntry(id)).not.toBeNull();
    expect(getEntry(old.id)).toBeNull();
    expect(liveAt('/law')).toBe(law.id);
    expect(getEntryByPath('/law/staff').fields.title).toBe('Staff'); // the edit still waits
    expect(getEntry(staff.id)).toMatchObject({ unpublished_changes: true, fields: { title: 'New staff' } });
    expect(liveAt('/law/staff/draft')).toBeUndefined();

    expect(restoreEntry(old.id).path).toBe('/law/old');
    expect(liveAt('/law/old')).toBe(old.id);
    expect(listDeleted()).toEqual([]);
    expect(restoreEntry(old.id)).toBeNull();
  });

  it('goes by the URL that the pages above have now', () => {
    const law = publish('Law');
    const staff = publish('Staff', law);
    const team = publish('Team', staff);
    remove(staff);
    edit(law, {}, 'law-school');
    restoreEntry(staff.id);
    expect(getEntry(team.id)).toMatchObject({ path: '/law-school/staff/team', live_path: '/law/staff/team' });
    remove(staff);
    approveEntry(law.id);
    expect(listDeleted()[0].url).toBe('/law-school/staff');
    restoreEntry(staff.id);
    expect(liveAt('/law-school/staff/team')).toBe(team.id);
    expect(liveAt('/law/staff/team')).toBeUndefined();
  });

  it("doesn't publish a new URL that was waiting", () => {
    const [from, to] = [publish('From'), publish('To')];
    const page = publish('Mover', from);
    edit(page, { parent: to.id });
    remove(page);
    restoreEntry(page.id);
    expect(liveAt('/from/mover')).toBe(page.id);
    expect(getEntry(page.id).path).toBe('/to/mover');

    // Its live place can go while it is deleted. It then has to come back too.
    remove(page);
    remove(from);
    expect(() => restoreEntry(page.id)).toThrow('"From" above it was deleted too');
    restoreEntry(from.id);
    restoreEntry(page.id);
    expect(liveAt('/from/mover')).toBe(page.id);
  });

  it('waits for a page that has its URL, and then for the live one', () => {
    const old = publish('Contact');
    remove(old);
    const next = publish('Contact');
    expect(() => restoreEntry(old.id)).toThrow('"Contact" is at /contact now');
    edit(next, {}, 'contact-2');
    expect(() => restoreEntry(old.id)).toThrow('still live at /contact');
    expect(getEntry(old.id)).toBeNull(); // nothing half done
    approveEntry(next.id);
    restoreEntry(old.id);
    expect(liveAt('/contact')).toBe(old.id);
    expect(liveAt('/contact-2')).toBe(next.id);
  });

  it('restores a link by itself', () => {
    const top = publish('Top');
    const link = createEntry({ contentType: 'link', fields: { label: 'Map', url: 'https://x.test', parent: top.id } });
    remove(link);
    expect(listDeleted()).toMatchObject([
      { entry_type: 'link', title: 'Map', url: 'https://x.test', pages_below: 0, live: false },
    ]);
    expect(restoreEntry(link.id).parent_id).toBe(top.id);
  });

  it('lists and restores nothing but pages and links', () => {
    const block = createEntry({ contentType: 'rich-text-section', fields: { body: '<p>Hi</p>' } });
    remove(block);
    expect(listDeleted()).toEqual([]);
    expect(restoreEntry(block.id)).toBeNull();
  });
});

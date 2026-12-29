// server/src/models/__tests__/pages.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import {
  createEntry,
  getEntry,
  updateEntry,
  getEntryByPath,
  listEntries,
  approveEntry,
} from '../entries.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const TEST_DB = '../data/test-pages.db';

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Path materialization', () => {
  it('top-level page gets path from slug', () => {
    const about = createEntry({
      contentType: 'page',
      fields: { title: 'About' },
    });
    expect(about.slug).toBe('about');
    expect(about.path).toBe('/about');
  });

  it('child page path includes parent slug', () => {
    const about = createEntry({
      contentType: 'page',
      fields: { title: 'About Path Test' },
    });
    const team = createEntry({
      contentType: 'page',
      fields: { title: 'Team', parent: about.id },
    });
    expect(team.path).toBe('/about-path-test/team');
  });

  it('moving a page to a new parent updates its path', () => {
    const about = createEntry({
      contentType: 'page',
      fields: { title: 'Company' },
    });
    const services = createEntry({
      contentType: 'page',
      fields: { title: 'Services' },
    });
    const team = createEntry({
      contentType: 'page',
      fields: { title: 'Our Team', parent: about.id },
    });
    expect(team.path).toBe('/company/our-team');

    // Move team under services
    const moved = updateEntry(team.id, {
      fields: { title: 'Our Team', parent: services.id },
    });
    expect(moved.path).toBe('/services/our-team');
  });

  it('moving a parent cascades path updates to descendants', () => {
    const root = createEntry({
      contentType: 'page',
      fields: { title: 'Root Page' },
    });
    const child = createEntry({
      contentType: 'page',
      fields: { title: 'Child Page', parent: root.id },
    });
    const grandchild = createEntry({
      contentType: 'page',
      fields: { title: 'Grandchild', parent: child.id },
    });

    expect(child.path).toBe('/root-page/child-page');
    expect(grandchild.path).toBe('/root-page/child-page/grandchild');

    // Move root under a new parent
    const newParent = createEntry({
      contentType: 'page',
      fields: { title: 'New Parent' },
    });
    updateEntry(root.id, {
      fields: { title: 'Root Page', parent: newParent.id },
    });

    // Descendants should have updated paths
    const updatedChild = getEntry(child.id);
    const updatedGrandchild = getEntry(grandchild.id);
    expect(updatedChild.path).toBe('/new-parent/root-page/child-page');
    expect(updatedGrandchild.path).toBe(
      '/new-parent/root-page/child-page/grandchild',
    );
  });
});

describe('Live page lookup (ADR 001)', () => {
  it('finds an approved page by path', () => {
    const page = createEntry({
      contentType: 'page',
      fields: { title: 'Live Page' },
    });
    expect(getEntryByPath('/live-page')).toBeNull(); // never approved

    approveEntry(page.id);
    expect(getEntryByPath('/live-page')?.id).toBe(page.id);
  });

  // Regression: the lookup used to gate on `status = 'approved'`, but saving an
  // edit resets status to 'pending' — which 404'd an already published page on
  // the live site the moment anyone touched it.
  it('keeps a published page live after it is edited', () => {
    const page = createEntry({
      contentType: 'page',
      fields: { title: 'Edited Page' },
    });
    approveEntry(page.id);

    updateEntry(page.id, { fields: { title: 'Edited Page', body: [] } });

    expect(getEntry(page.id).status).toBe('pending'); // draft is pending...
    expect(getEntryByPath('/edited-page')?.id).toBe(page.id); // ...but still live
  });

  it('lists published pages including ones with pending edits', () => {
    const page = createEntry({
      contentType: 'page',
      fields: { title: 'Listed Page' },
    });
    approveEntry(page.id);
    updateEntry(page.id, { fields: { title: 'Listed Page', body: [] } });

    const ids = listEntries('page', { published: true }).map((p) => p.id);
    expect(ids).toContain(page.id);
  });

  // Regression: visitors got the draft fields, so removing, adding or moving
  // content on a published page went live before anyone approved it.
  it('serves the approved fields while newer edits are pending', () => {
    const page = createEntry({
      contentType: 'page',
      fields: { title: 'Approved Fields', body: [{ row: [{ blockId: 'ent_a', span: 12 }] }] },
    });
    approveEntry(page.id);
    updateEntry(page.id, { fields: { title: 'Approved Fields', body: [] } });

    expect(getEntryByPath('/approved-fields').fields.body).toHaveLength(1);
    const listed = listEntries('page', { published: true }).find((p) => p.id === page.id);
    expect(listed.fields.body).toHaveLength(1);

    approveEntry(page.id);
    expect(getEntryByPath('/approved-fields').fields.body).toHaveLength(0);
  });

  it('never lists or serves a page that was never approved', () => {
    const draft = createEntry({
      contentType: 'page',
      fields: { title: 'Draft Only' },
    });

    expect(getEntryByPath('/draft-only')).toBeNull();
    expect(listEntries('page', { published: true }).map((p) => p.id)).not.toContain(
      draft.id,
    );
  });
});

describe('URLs of published pages', () => {
  const add = (title, parent) =>
    createEntry({ contentType: 'page', fields: { title, ...(parent && { parent: parent.id }) } });
  const publish = (title, parent) => approveEntry(add(title, parent).id);
  const liveAt = (url) => getEntryByPath(url)?.id;
  const edit = (page, fields, slug) =>
    updateEntry(page.id, { fields: { ...getEntry(page.id).fields, ...fields }, slug });

  it('follow the title only until the page is published', () => {
    const page = add('First Name');
    expect(edit(page, { title: 'Second Name' }).path).toBe('/second-name');
    approveEntry(page.id);
    expect(edit(page, { title: 'Third Name' }).path).toBe('/second-name');
    approveEntry(page.id);
    expect(liveAt('/second-name')).toBe(page.id);
  });

  it('keep a slug that was set by hand before publishing', () => {
    const page = add('Hand Set');
    edit(page, {}, 'My own URL');
    expect(edit(page, { title: 'Hand Set Again' }).path).toBe('/my-own-url');
  });

  it('refuse a slug with nothing usable in it', () => {
    expect(() => edit(add('Bad Slug'), {}, '!!!')).toThrow(/Validation/);
  });

  it('change on approval, along with live pages below', () => {
    const top = publish('Url Top');
    const middle = add('Url Middle', top); // never published
    const leaf = publish('Url Leaf', middle);
    expect(liveAt('/url-top/url-middle/url-leaf')).toBe(leaf.id);

    edit(top, {}, 'url-new');
    expect(getEntry(top.id).unpublished_changes).toBe(true);
    expect(liveAt('/url-top')).toBe(top.id);
    expect(liveAt('/url-new')).toBeUndefined();
    expect(getEntryByPath('/url-top').path).toBe('/url-top');

    // Approving a page below doesn't publish the change above it.
    approveEntry(leaf.id);
    expect(liveAt('/url-top/url-middle/url-leaf')).toBe(leaf.id);

    approveEntry(top.id);
    expect(liveAt('/url-top')).toBeUndefined();
    expect(liveAt('/url-new')).toBe(top.id);
    expect(liveAt('/url-new/url-middle/url-leaf')).toBe(leaf.id);
    expect(liveAt('/url-new/url-middle')).toBeUndefined();
  });

  it('wait for approval when a page moves to another parent', () => {
    const [from, to] = [publish('Move From'), publish('Move To')];
    const page = publish('Mover', from);
    edit(page, { parent: to.id });
    expect(liveAt('/move-from/mover')).toBe(page.id);
    approveEntry(page.id);
    expect(liveAt('/move-from/mover')).toBeUndefined();
    expect(liveAt('/move-to/mover')).toBe(page.id);
  });

  it("can't take over a URL that is still live", () => {
    const old = publish('Taken');
    edit(old, {}, 'taken-old');
    const next = add('Taken');
    expect(() => approveEntry(next.id)).toThrow('"Taken" is still live at /taken');
    expect(getEntry(next.id).approved_revision_id).toBeNull(); // nothing half done
    expect(liveAt('/taken')).toBe(old.id);
    approveEntry(old.id);
    approveEntry(next.id);
    expect(liveAt('/taken')).toBe(next.id);
  });

  it('refuse half of a swap that would put two pages inside each other', () => {
    const outer = publish('Swap Outer');
    const inner = publish('Swap Inner', outer);
    edit(inner, { parent: '' });
    edit(outer, { parent: inner.id });
    expect(() => approveEntry(outer.id)).toThrow(/Approve that page first/);
    approveEntry(inner.id);
    approveEntry(outer.id);
    expect(liveAt('/swap-inner/swap-outer')).toBe(outer.id);
  });
});

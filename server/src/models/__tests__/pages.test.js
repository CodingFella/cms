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

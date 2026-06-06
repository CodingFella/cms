// server/src/models/__tests__/pages.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { createEntry, getEntry, updateEntry } from '../entries.js';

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

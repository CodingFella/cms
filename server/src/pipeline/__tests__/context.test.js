// server/src/pipeline/__tests__/context.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { register, getType } from '../../types/registry.js';
import { approveEntry, createEntry } from '../../models/entries.js';
import { buildContext } from '../context.js';
import { run, generateId } from '../../db/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const TEST_DB = '../data/test-context.db';

const siteConfig = {
  site: { name: 'Test Site', baseUrl: 'http://localhost:3000' },
};

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Context loaders', () => {
  it('loadEntries returns enriched entries', () => {
    // Create some hero blocks
    const hero1 = createEntry({
      contentType: 'hero',
      fields: { headline: 'Hero One' },
    });
    const hero2 = createEntry({
      contentType: 'hero',
      fields: { headline: 'Hero Two' },
    });
    const hero3 = createEntry({
      contentType: 'hero',
      fields: { headline: 'Hero Three' },
    });

    const context = buildContext(hero1, siteConfig);

    approveEntry(hero1.id);
    approveEntry(hero2.id);
    approveEntry(hero3.id);

    const results = context.loadEntries('hero', { limit: 5 });

    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThanOrEqual(3);
    // Verify they're enriched (ran through the driver), not raw
    expect(results[0]).toHaveProperty('headline');
  });

  it('loadEntries respects limit', () => {
    const context = buildContext(
      createEntry({ contentType: 'hero', fields: { headline: 'Limit Test' } }),
      siteConfig,
    );
    const results = context.loadEntries('hero', { limit: 2 });

    expect(results.length).toBeLessThanOrEqual(2);
  });

  it('loadEntries defaults to approved status', () => {
    const pending = createEntry({
      contentType: 'hero',
      fields: { headline: 'Pending Hero' },
    });
    // pending stays as 'pending' status

    const context = buildContext(pending, siteConfig);
    const results = context.loadEntries('hero');

    const found = results.find((e) => e.id === pending.id);
    expect(found).toBeUndefined();
  });

  it('loadEntry fetches a single entry by ID', () => {
    const hero = createEntry({
      contentType: 'hero',
      fields: { headline: 'Findable Hero' },
    });

    const context = buildContext(hero, siteConfig);
    const result = context.loadEntry('hero', hero.id);

    expect(result).not.toBeNull();
    expect(result.headline).toBe('Findable Hero');
  });

  it('loadEntry fetches a page by path', () => {
    const page = createEntry({
      contentType: 'page',
      fields: { title: 'Context Slug Test' },
    });

    const context = buildContext(page, siteConfig);
    const result = context.loadEntry('page', '/context-slug-test');

    expect(result).not.toBeNull();
  });

  it('loadEntry returns null for unknown ID', () => {
    const hero = createEntry({
      contentType: 'hero',
      fields: { headline: 'Whatever' },
    });

    const context = buildContext(hero, siteConfig);
    const result = context.loadEntry('hero', 'nonexistent_id');

    expect(result).toBeNull();
  });
});

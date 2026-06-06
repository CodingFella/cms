// src/pipeline/__tests__/composition.test.js

// server/src/pipeline/__tests__/composition.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { approveEntry, createEntry } from '../../models/entries.js';
import { buildContext } from '../context.js';
import { renderCompositionGrid } from '../composition.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const TEST_DB = '../data/test-composition.db';

const siteConfig = {
  site: { name: 'Test Site', baseUrl: 'http://localhost:3000' },
};

let hero1, hero2;

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  hero1 = createEntry({
    contentType: 'hero',
    fields: { headline: 'First Hero', subhead: 'Welcome' },
  });
  hero2 = createEntry({
    contentType: 'hero',
    fields: { headline: 'Second Hero', subhead: 'Hello' },
  });

  approveEntry(hero1);
  approveEntry(hero2);
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Composition renderer', () => {
  it('renders two blocks in separate rows', () => {
    const grid = [
      { row: [{ blockId: hero1.id, span: 12 }] },
      { row: [{ blockId: hero2.id, span: 12 }] },
    ];
    const context = buildContext(hero1, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('class="grid grid-cols-12 gap-6"');
    expect(html).toContain('class="col-span-12"');
    expect(html).toContain('First Hero');
    expect(html).toContain('Second Hero');
  });

  it('renders two blocks side by side in one row', () => {
    const grid = [
      {
        row: [
          { blockId: hero1.id, span: 6 },
          { blockId: hero2.id, span: 6 },
        ],
      },
    ];
    const context = buildContext(hero1, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('class="col-span-6"');
    expect(html).toContain('First Hero');
    expect(html).toContain('Second Hero');
  });

  it('returns empty string for empty composition', () => {
    const context = buildContext(hero1, siteConfig);
    expect(renderCompositionGrid([], context)).toBe('');
    expect(renderCompositionGrid(null, context)).toBe('');
  });

  it('skips missing block entries gracefully', () => {
    const grid = [{ row: [{ blockId: 'nonexistent_id', span: 12 }] }];
    const context = buildContext(hero1, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('class="grid grid-cols-12 gap-6"');
    expect(html).not.toContain('First Hero');
  });
});

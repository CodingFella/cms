// server/src/pipeline/__tests__/container.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { approveEntry, createEntry } from '../../models/entries.js';
import { buildContext } from '../context.js';
import { renderCompositionGrid } from '../composition.js';
import { registerHelpers } from '../helpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const TEST_DB = '../data/test-container.db';

const siteConfig = {
  site: { name: 'Test Site', baseUrl: 'http://localhost:3000' },
};

let hero1, hero2, container;

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  registerHelpers();
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  hero1 = createEntry({
    contentType: 'hero',
    fields: { headline: 'Inner Hero One' },
  });
  hero2 = createEntry({
    contentType: 'hero',
    fields: { headline: 'Inner Hero Two' },
  });

  container = createEntry({
    contentType: 'container',
    fields: {
      padding: 'large',
      background: 'dark',
      maxWidth: 'wide',
      grid: [
        {
          row: [
            { blockId: hero1.id, span: 6 },
            { blockId: hero2.id, span: 6 },
          ],
        },
      ],
    },
  });

  approveEntry(hero1);
  approveEntry(hero2);
  approveEntry(container);
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Container rendering', () => {
  it('container renders its inner blocks', () => {
    const grid = [{ row: [{ blockId: container.id, span: 12 }] }];
    const context = buildContext(container, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('Inner Hero One');
    expect(html).toContain('Inner Hero Two');
  });

  it('inner blocks are wrapped in their own grid', () => {
    const grid = [{ row: [{ blockId: container.id, span: 12 }] }];
    const context = buildContext(container, siteConfig);
    const html = renderCompositionGrid(grid, context);

    // Outer grid + container's inner grid = at least 2 grid wrappers
    const gridCount = (html.match(/grid grid-cols-12/g) || []).length;
    expect(gridCount).toBeGreaterThanOrEqual(2);
  });

  it('container applies styling fields', () => {
    const grid = [{ row: [{ blockId: container.id, span: 12 }] }];
    const context = buildContext(container, siteConfig);
    const html = renderCompositionGrid(grid, context);

    // These depend on how your container template maps enum values to classes
    expect(html).toContain('dark');
  });
  it('nested container renders blocks two levels deep', () => {
    const deepHero = createEntry({
      contentType: 'hero',
      fields: { headline: 'Deep Nested Hero' },
    });

    const innerContainer = createEntry({
      contentType: 'container',
      fields: {
        padding: 'small',
        background: 'light',
        maxWidth: 'narrow',
        grid: [{ row: [{ blockId: deepHero.id, span: 12 }] }],
      },
    });

    const outerContainer = createEntry({
      contentType: 'container',
      fields: {
        padding: 'large',
        background: 'dark',
        maxWidth: 'full',
        grid: [{ row: [{ blockId: innerContainer.id, span: 12 }] }],
      },
    });

    approveEntry(deepHero);
    approveEntry(innerContainer);
    approveEntry(outerContainer);

    const grid = [{ row: [{ blockId: outerContainer.id, span: 12 }] }];
    const context = buildContext(outerContainer, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('Deep Nested Hero');
    // 3 grids: page-level + outer container + inner container
    const gridCount = (html.match(/grid grid-cols-12/g) || []).length;
    expect(gridCount).toBeGreaterThanOrEqual(3);
  });

  it('container can hold a mix of blocks and nested containers', () => {
    const standaloneHero = createEntry({
      contentType: 'hero',
      fields: { headline: 'Standalone Block' },
    });

    const nestedHero = createEntry({
      contentType: 'hero',
      fields: { headline: 'Nested Block' },
    });

    const innerContainer = createEntry({
      contentType: 'container',
      fields: {
        padding: 'medium',
        background: 'none',
        maxWidth: 'wide',
        grid: [{ row: [{ blockId: nestedHero.id, span: 12 }] }],
      },
    });

    const mixedContainer = createEntry({
      contentType: 'container',
      fields: {
        padding: 'large',
        background: 'brand',
        maxWidth: 'full',
        grid: [
          {
            row: [
              { blockId: standaloneHero.id, span: 6 },
              { blockId: innerContainer.id, span: 6 },
            ],
          },
        ],
      },
    });

    approveEntry(standaloneHero);
    approveEntry(nestedHero);
    approveEntry(innerContainer);
    approveEntry(mixedContainer);

    const grid = [{ row: [{ blockId: mixedContainer.id, span: 12 }] }];
    const context = buildContext(mixedContainer, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('Standalone Block');
    expect(html).toContain('Nested Block');
  });

  it('empty container grid renders without errors', () => {
    const emptyContainer = createEntry({
      contentType: 'container',
      fields: {
        padding: 'medium',
        background: 'none',
        maxWidth: 'full',
        grid: [],
      },
    });

    approveEntry(emptyContainer);

    const grid = [{ row: [{ blockId: emptyContainer.id, span: 12 }] }];
    const context = buildContext(emptyContainer, siteConfig);
    const html = renderCompositionGrid(grid, context);

    expect(html).toContain('container-block');
    expect(html).not.toContain('undefined');
  });
});

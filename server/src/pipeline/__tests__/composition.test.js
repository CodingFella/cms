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

    expect(html).toContain('class="row grid grid-cols-12 ');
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

    expect(html).toBe(''); // and leaves no empty row behind
  });

  it('puts a photo with a side in one row with the text after it', () => {
    const text = createEntry({ contentType: 'rich-text-section', fields: { body: '<p>Words</p>' } });
    const image = (position) =>
      createEntry({ contentType: 'image', fields: { caption: 'Photo', position }, validate: false });
    const outline = (...rows) =>
      renderCompositionGrid(
        rows.map(([{ id }, background]) => ({ row: [{ blockId: id, span: 12 }], background })),
        buildContext(hero1, siteConfig, 'preview'),
      ).match(/class="(band|row float-row|row)|data-side="\w+"/g);
    const float = ['class="row float-row', 'data-side="left"'];

    expect(outline([image('left')], [text], [text])).toEqual([...float, 'class="row']);
    expect(outline([image('left'), 'dark'], [text, 'dark'])).toEqual(['class="band', ...float]);
    // Nothing to run around it: no text, or text on another background
    expect(outline([image('left')], [hero1])).toEqual(['class="row', 'class="row']);
    expect(outline([image('left')])).toEqual(['class="row']);
    expect(outline([image('left')], [text, 'dark'])).toEqual(['class="row', 'class="band', 'class="row']);
    expect(outline([image('full')], [text])).toEqual(['class="row', 'class="row']);
  });

  it('puts neighboring rows with the same background in one band', () => {
    const text = createEntry({ contentType: 'rich-text-section', fields: { body: '<p>Words</p>' } });
    const row = (background, { id } = text) => ({ row: [{ blockId: id, span: 12 }], background });
    const outline = (rows) =>
      renderCompositionGrid(rows, buildContext(hero1, siteConfig, 'preview'))
        .match(/<div class="(band[^"]*|row)/g)
        .map((tag) => tag.replace('<div class="', ''));

    expect(outline([row('light'), row('light'), row('dark'), row()])).toEqual([
      'band bg-light', 'row', 'row', 'band bg-dark', 'row', 'row',
    ]);
    // A hero has a background of its own, and an unknown one is no class.
    expect(outline([row('light', hero1), row('"><script>')])).toEqual(['row', 'row']);
  });
});

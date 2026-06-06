// server/src/types/__tests__/loader.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../loader.js'; // ← need to confirm this export name
import { getType } from '../registry.js';

const TEST_DB = '../data/test-loader.db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');

function fromRoot(...segments) {
  return path.join(PROJECT_ROOT, ...segments);
}

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  await loadAllTypes(fromRoot('content-types'));
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Type Loader', () => {
  it("page type is loaded with entryType 'page'", () => {
    const pageType = getType('page');
    expect(pageType).toBeDefined();
    expect(pageType.entryType).toBe('page');
  });

  it("layout type is loaded with entryType 'layout'", () => {
    const layoutType = getType('layout');
    expect(layoutType).toBeDefined();
    expect(layoutType.entryType).toBe('layout');
  });

  it("hero block type is loaded with entryType 'block'", () => {
    const heroType = getType('hero');
    expect(heroType).toBeDefined();
    expect(heroType.entryType).toBe('block');
  });
});

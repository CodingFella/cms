// editor/src/pages/__tests__/CompositionEditor.test.jsx
//
// Smoke test for the highest-traffic screen in the editor: opening a page.
// It drives the real hooks (useEntry → useCompositionBlocks → CompositionCanvas
// → SortableComposition) against a fake api, so a crash anywhere in that chain
// fails here instead of blank-screening the app.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AuthContext } from '@/contexts/AuthContext';
import CompositionEditor from '@/pages/CompositionEditor';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_TYPES = path.resolve(__dirname, '../../../../content-types');

function schemaFor(name) {
  return JSON.parse(
    readFileSync(path.join(CONTENT_TYPES, name, 'schema.json'), 'utf8'),
  );
}

// Content types as /editor/types returns them.
const TYPES = ['page', 'layout', 'hero', 'rich-text-section', 'cta-band', 'accordion'].map(
  (name) => ({ id: `ct_${name}`, name, schema: schemaFor(name) }),
);

const revs = { approved_revision_id: 'rev_1', latest_revision_id: 'rev_1' };

// The seeded Home page: hero + rich-text-section + cta-band, on a layout.
const BLOCKS = {
  blk_hero: {
    id: 'blk_hero',
    content_type_id: 'ct_hero',
    status: 'approved',
    ...revs,
    fields: {
      headline: { text: 'Welcome to My CMS', level: 'h1' },
      subhead: 'Build pages from blocks, approve them, and publish',
    },
  },
  blk_intro: {
    id: 'blk_intro',
    content_type_id: 'ct_rich-text-section',
    status: 'approved',
    ...revs,
    fields: { body: '<p>This site is powered by a homegrown CMS.</p>', maxWidth: 'narrow' },
  },
  blk_cta: {
    id: 'blk_cta',
    content_type_id: 'ct_cta-band',
    status: 'approved',
    ...revs,
    fields: { headline: 'Want to know who builds this?', background: 'brand' },
  },
};

const HOME_PAGE = {
  id: 'pg_home',
  content_type_id: 'ct_page',
  entry_type: 'page',
  slug: 'home',
  path: '/home',
  status: 'approved',
  ...revs,
  updated_at: '2026-08-13T00:00:00.000Z',
  fields: {
    title: 'Home',
    layout: 'lay_main',
    body: [
      { row: [{ blockId: 'blk_hero', span: 12 }] },
      { row: [{ blockId: 'blk_intro', span: 12 }] },
      { row: [{ blockId: 'blk_cta', span: 12 }] },
    ],
  },
};

const LAYOUT = {
  id: 'lay_main',
  content_type_id: 'ct_layout',
  entry_type: 'layout',
  status: 'approved',
  ...revs,
  fields: { name: 'Main', isDefault: true, composition: [], slotPosition: 0 },
};

const api = vi.fn(async (url) => {
  if (url === '/editor/types') return { data: TYPES };
  if (url === '/editor/entries/page/pg_home') return { data: HOME_PAGE };
  if (url === '/editor/entries/layout/lay_main') return { data: LAYOUT };
  if (url === '/editor/entries/layout') return { data: [LAYOUT] };
  const blockMatch = url.match(/^\/editor\/entries\/block\/(.+)$/);
  if (blockMatch) return { data: BLOCKS[blockMatch[1]] };
  throw new Error(`Unexpected request: ${url}`);
});

vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const auth = { user: { id: 'u1', role: 'admin' }, login: vi.fn(), logout: vi.fn() };

function renderHome() {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/pages/pg_home']}>
        <Routes>
          <Route
            path="/pages/:id"
            element={<CompositionEditor kind="page" pageMap={{}} />}
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

let errorSpy;
beforeEach(() => {
  api.mockClear();
  // React logs render errors through console.error; fail loudly instead.
  errorSpy = vi.spyOn(console, 'error').mockImplementation((...args) => {
    throw new Error(`console.error during render: ${args[0]}`);
  });
});
afterEach(() => errorSpy.mockRestore());

describe('opening a page in the editor', () => {
  // Regression: `blocks` briefly contains entries that haven't been fetched,
  // and CompositionEditor computes its approval state from them BEFORE gating
  // on blocksLoading. That threw and blank-screened the editor on every page.
  it('renders the seeded Home page without crashing', async () => {
    const { container } = renderHome();

    await waitFor(() =>
      expect(screen.getByText('Welcome to My CMS')).toBeDefined(),
    );

    // Every block resolved and is labelled by its own content.
    expect(screen.getByText('Want to know who builds this?')).toBeDefined();
    expect(container.textContent).toContain('This site is powered by a homegrown CMS');
  });

  it('fetches each composition block exactly once', async () => {
    renderHome();
    await waitFor(() =>
      expect(screen.getByText('Welcome to My CMS')).toBeDefined(),
    );

    const blockCalls = api.mock.calls
      .map(([url]) => url)
      .filter((url) => url.startsWith('/editor/entries/block/'));
    expect(blockCalls).toHaveLength(3);
    expect(new Set(blockCalls).size).toBe(3);
  });
});

// editor/src/pages/__tests__/CompositionEditor.test.jsx
//
// Smoke test for the highest-traffic screen in the editor: opening a page.
// It drives the real hooks (useEntry → useCompositionBlocks → CompositionCanvas
// → PageDocument) against a fake api, so a crash anywhere in that chain
// fails here instead of blank-screening the app.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AuthContext } from '@/contexts/AuthContext';
import CompositionEditor from '@/pages/CompositionEditor';
import { usePreviewPanel } from '@/hooks/usePreviewPanel';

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

let savedPage;
const api = vi.fn(async (url, options) => {
  if (url.startsWith('/preview/')) return { data: { html: '<!doctype html><p>Rendered</p>' } };
  if (options?.method) {
    if (url.endsWith('/approve')) return { data: savedPage };
    const id = options.method === 'POST' ? 'blk_new' : url.split('/').at(-1);
    const existing = BLOCKS[id] || (id === 'pg_home' ? HOME_PAGE : { id });
    const data = { ...existing, ...options.body, status: 'pending' };
    if (id === 'pg_home') savedPage = data;
    return { data };
  }
  if (url === '/editor/types') return { data: TYPES };
  if (url === '/editor/entries/page/pg_home') return { data: HOME_PAGE };
  if (url === '/editor/entries/layout/lay_main') return { data: LAYOUT };
  if (url === '/editor/entries/layout') return { data: [LAYOUT] };
  const blockMatch = url.match(/^\/editor\/entries\/block\/(.+)$/);
  if (blockMatch) return { data: BLOCKS[blockMatch[1]] || { id: blockMatch[1], fields: {} } };
  throw new Error(`Unexpected request: ${url}`);
});

vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const auth = { user: { id: 'u1', role: 'admin' }, login: vi.fn(), logout: vi.fn() };

function PageWithPreview() {
  return <CompositionEditor kind="page" pageMap={{}} preview={usePreviewPanel()} />;
}

function renderHome() {
  // A data router, like App.jsx: the unsaved-changes guard needs one.
  const router = createMemoryRouter(
    [{ path: '/pages/:id', element: <PageWithPreview /> }],
    { initialEntries: ['/pages/pg_home'] },
  );
  return render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
}

const writes = () =>
  api.mock.calls
    .filter(([, options]) => options?.method)
    .map(([url, { method, body }]) => [method, url, body.fields]);

let errorSpy;
beforeEach(() => {
  api.mockClear();
  // React logs render errors through console.error; fail loudly instead.
  errorSpy = vi.spyOn(console, 'error').mockImplementation((...args) => {
    throw new Error(`console.error during render: ${args.map((a) => a?.stack || a).join(" ")}`);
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
      expect(screen.getByDisplayValue('Welcome to My CMS')).toBeDefined(),
    );

    // Every block resolved and is labelled by its own content.
    expect(screen.getByDisplayValue('Want to know who builds this?')).toBeDefined();
    expect(container.textContent).toContain('This site is powered by a homegrown CMS');
  });

  it('fetches each composition block exactly once', async () => {
    renderHome();
    await waitFor(() =>
      expect(screen.getByDisplayValue('Welcome to My CMS')).toBeDefined(),
    );

    const blockCalls = api.mock.calls
      .map(([url]) => url)
      .filter((url) => url.startsWith('/editor/entries/block/'));
    expect(blockCalls).toHaveLength(3);
    expect(new Set(blockCalls).size).toBe(3);
  });
});

describe('editing the page document', () => {
  async function openHome() {
    renderHome();
    await waitFor(() => expect(screen.getByDisplayValue('Welcome to My CMS')).toBeDefined());
    return document.querySelector('.page-document').editor;
  }
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

  it('shows text sections as plain text and other types as cards', async () => {
    const editor = await openHome();
    const top = editor.getJSON().content.map((n) => n.type);
    expect(top).toEqual(['paragraph', 'embed', 'paragraph', 'embed', 'paragraph']);
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
  });

  it('saves only the section that changed, and not the page', async () => {
    const editor = await openHome();
    act(() => editor.commands.insertContentAt(4, 'Hi! '));
    save();
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
    expect(writes()).toEqual([
      [
        'PUT',
        '/editor/entries/block/blk_intro',
        { body: '<p>Hi! This site is powered by a homegrown CMS.</p>', maxWidth: 'narrow' },
      ],
    ]);
  });

  it('saves a card edit through the same Save button', async () => {
    await openHome();
    fireEvent.change(screen.getByDisplayValue('Want to know who builds this?'), {
      target: { value: 'Say hello' },
    });
    save();
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
    expect(writes()).toEqual([
      ['PUT', '/editor/entries/block/blk_cta', { headline: 'Say hello', background: 'brand' }],
    ]);
  });

  it('creates new text, and drops a removed block from the page without deleting it', async () => {
    const editor = await openHome();
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size - 1, 'New ending');
      editor.commands.deleteRange({ from: 2, to: 3 }); // the hero
    });
    save();
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
    const [create, page, ...rest] = writes();
    expect(create).toEqual([
      'POST',
      '/editor/entries/rich-text-section',
      { body: '<p>New ending</p>' },
    ]);
    expect(page[2].body.map((r) => r.row[0].blockId)).toEqual(['blk_intro', 'blk_cta', 'blk_new']);
    expect(rest).toEqual([]);
  });

  it('keeps the edit and shows the message when a block is invalid', async () => {
    await openHome();
    fireEvent.change(screen.getByDisplayValue('Want to know who builds this?'), {
      target: { value: '' },
    });
    const error = Object.assign(new Error('Validation failed'), {
      fields: { headline: 'This field is required' },
    });
    api.mockImplementationOnce(async () => {
      throw error;
    });
    save();
    await waitFor(() => expect(screen.getByText('This field is required')).toBeDefined());
    expect(screen.getByRole('alert').textContent).toContain('not saved');
    expect(screen.getByText('Unsaved changes')).toBeDefined();
  });

  // Regression: the refresh after approving used the block list from before the
  // save, so a block added just then kept its old status.
  it('refreshes blocks that were created by the save before approving', async () => {
    const editor = await openHome();
    act(() => editor.commands.insertContentAt(editor.state.doc.content.size - 1, 'New'));
    api.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(api.mock.calls.some(([url, o]) => !o && url.endsWith('/block/blk_new'))).toBe(true),
    );
  });
});

describe('the side-by-side preview', () => {
  const toggle = () => fireEvent.click(screen.getByRole('button', { name: 'Preview' }));
  const requests = () =>
    api.mock.calls.filter(([url]) => url === '/preview/page/pg_home').map(([, o]) => o.body);

  async function openHome() {
    renderHome();
    await waitFor(() => expect(screen.getByDisplayValue('Welcome to My CMS')).toBeDefined());
    return document.querySelector('.page-document').editor;
  }

  it('renders unsaved edits without saving them', async () => {
    const editor = await openHome();
    toggle();
    await waitFor(() => expect(requests()).toHaveLength(1));
    expect(requests()[0]).toEqual({ body: HOME_PAGE.fields.body, drafts: {} });

    fireEvent.change(screen.getByDisplayValue('Want to know who builds this?'), {
      target: { value: 'Say hello' },
    });
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size - 1, 'New ending');
    });
    await waitFor(() => expect(requests()).toHaveLength(2)); // one for both edits
    const { body, drafts } = requests()[1];
    const newId = body.at(-1).row[0].blockId;
    expect(body).toHaveLength(4);
    expect(drafts).toEqual({
      blk_cta: { type: null, fields: { headline: 'Say hello', background: 'brand' } },
      [newId]: { type: 'rich-text-section', fields: { body: '<p>New ending</p>' } },
    });
    expect(screen.getByText('Unsaved changes')).toBeDefined();
    expect(api.mock.calls.some(([url, o]) => o && url.startsWith('/editor/'))).toBe(false);
  });

  it('keeps the open document, and its unsaved work, when toggled', async () => {
    const editor = await openHome();
    act(() => editor.commands.insertContentAt(4, 'Hi! '));
    toggle();
    toggle();
    expect(document.querySelector('.page-document').editor).toBe(editor);
    expect(editor.getText()).toContain('Hi! ');
  });
});

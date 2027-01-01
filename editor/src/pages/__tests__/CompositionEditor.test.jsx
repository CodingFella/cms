// editor/src/pages/__tests__/CompositionEditor.test.jsx
//
// Smoke test for the highest-traffic screen in the editor: opening a page.
// It drives the real hooks (useEntry → useCompositionBlocks → CompositionCanvas
// → PageDocument) against a fake api, so a crash anywhere in that chain
// fails here instead of blank-screening the app.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TextSelection } from '@tiptap/pm/state';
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
const TYPES = ['page', 'layout', 'hero', 'rich-text-section', 'cta-band', 'accordion', 'related-links', 'side-card', 'data-table', 'section-banner'].map(
  (name) => ({ id: `ct_${name}`, name, schema: schemaFor(name) }),
);

const revs = { approved_revision_id: 'rev_1' };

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
    fields: { body: '<p>This site is powered by a homegrown CMS.</p>' },
  },
  blk_cta: {
    id: 'blk_cta',
    content_type_id: 'ct_cta-band',
    status: 'approved',
    ...revs,
    fields: { headline: 'Want to know who builds this?', background: 'brand' },
  },
};

// The seeded Main layout: a header block above the page and a footer below it.
const LAYOUT_BLOCKS = Object.fromEntries(
  [['blk_header', 'My CMS'], ['blk_footer', '© 2026 My CMS']].map(([id, text]) => [
    id,
    {
      id,
      content_type_id: 'ct_hero',
      status: 'approved',
      ...revs,
      fields: { headline: { text, level: 'h1' } },
    },
  ]),
);

const HOME_PAGE = {
  id: 'pg_home',
  content_type_id: 'ct_page',
  entry_type: 'page',
  slug: 'home',
  path: '/home',
  live_path: '/home',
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
  fields: {
    name: 'Main',
    isDefault: true,
    slotPosition: 1,
    composition: [
      { row: [{ blockId: 'blk_header', span: 12 }] },
      { row: [{ blockId: 'blk_footer', span: 12 }] },
    ],
  },
};

// What the server says about Home's sidebar; a test may set its own.
const HOME_SIDEBAR = {
  type: 'menu',
  hasColumn: false,
  layout: { id: 'lay_main', name: 'Main', sidebarType: 'inherit', hasBlocks: true },
  parent: null,
  menu: null,
  parts: [{ page: { id: 'pg_home', title: 'Home' }, blocks: [] }],
};
let sidebar = HOME_SIDEBAR;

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
  if (url === '/editor/pages/pg_home/sidebar') return { data: sidebar };
  if (url === '/editor/entries/layout/lay_main') return { data: LAYOUT };
  if (url.startsWith('/editor/options/page')) {
    return { data: [{ id: 'pg_visits', label: 'Visits', path: '/visits' }] };
  }
  if (url === '/editor/entries/layout') return { data: [LAYOUT] };
  const blockMatch = url.match(/^\/editor\/entries\/block\/(.+)$/);
  if (blockMatch) return { data: { ...BLOCKS, ...LAYOUT_BLOCKS }[blockMatch[1]] || { id: blockMatch[1], fields: {} } };
  throw new Error(`Unexpected request: ${url}`);
});

vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const auth = { user: { id: 'u1', role: 'admin' }, login: vi.fn(), logout: vi.fn() };

function PageWithPreview({ part, pageMap = {} }) {
  return (
    <CompositionEditor kind="page" part={part} pageMap={pageMap} preview={usePreviewPanel()} />
  );
}

let router;
function renderHome({ at = '/pages/pg_home', pageMap } = {}) {
  // A data router, like App.jsx: the unsaved-changes guard needs one.
  router = createMemoryRouter(
    [
      { path: '/pages/:id', element: <PageWithPreview pageMap={pageMap} /> },
      { path: '/pages/:id/sidebar', element: <PageWithPreview part="sidebar" pageMap={pageMap} /> },
      { path: '/pages/:id/department', element: <PageWithPreview part="department" pageMap={pageMap} /> },
    ],
    { initialEntries: [at] },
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
      .filter((url) => url.startsWith('/editor/entries/block/'))
      .filter((url) => !LAYOUT_BLOCKS[url.split('/').at(-1)]);
    expect(blockCalls).toHaveLength(3);
    expect(new Set(blockCalls).size).toBe(3);
  });
});

describe('the path and settings under the title', () => {
  async function openMenu() {
    renderHome();
    await waitFor(() => expect(screen.getByDisplayValue('Welcome to My CMS')).toBeDefined());
    const trigger = await screen.findByRole('button', { name: 'Page settings' });
    await act(async () => fireEvent.click(trigger)); // the layout list loads
    return trigger;
  }

  it('links a live page to its public path', async () => {
    renderHome();
    const link = await screen.findByRole('link', { name: '/home' });
    expect(link.getAttribute('href')).toMatch(/\/home$/);
  });

  it('changes the URL, and links to the old one until approval', async () => {
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit URL' }));
    const input = screen.getByLabelText('URL');
    const saveUrl = screen.getByRole('button', { name: 'Save URL' });
    expect(input.value).toBe('home');
    expect(saveUrl.disabled).toBe(true);
    expect(screen.getByText(/This is the home page/)).toBeDefined();

    // A refused name stays in the form with the reason.
    fireEvent.change(input, { target: { value: 'about' } });
    api.mockImplementationOnce(async () => {
      throw new Error('That name is already used');
    });
    await act(async () => fireEvent.click(saveUrl));
    expect(screen.getByText('That name is already used')).toBeDefined();

    fireEvent.change(input, { target: { value: 'start' } });
    api.mockImplementationOnce(async (url, options) => {
      expect(options.body).toEqual({ slug: 'start' });
      return { data: { ...HOME_PAGE, slug: 'start', path: '/start', unpublished_changes: true } };
    });
    await act(async () => fireEvent.click(saveUrl));
    expect(screen.queryByLabelText('URL')).toBeNull();
    expect(screen.getByRole('link', { name: '/home' })).toBeDefined();
    expect(screen.getByText('/start once published')).toBeDefined();
    expect(screen.getByText('Modified')).toBeDefined();
  });

  it('links to the layout from its menu', async () => {
    const trigger = await openMenu();
    expect(screen.getByRole('link', { name: 'Edit layout' }).getAttribute('href')).toBe(
      '/layouts/lay_main',
    );
    expect(screen.getByText(/comes from the Main layout/)).toBeDefined();
    fireEvent.click(trigger);
    expect(screen.queryByRole('link', { name: 'Edit layout' })).toBeNull();
  });

  it('saves a new layout and keeps unsaved text', async () => {
    await openMenu();
    const { editor } = document.querySelector('.page-document');
    act(() => editor.commands.insertContentAt(4, 'Hi! '));
    const select = screen.getByLabelText('Layout');
    await waitFor(() => expect(select.disabled).toBe(false));
    sidebar = { ...HOME_SIDEBAR, layout: { ...HOME_SIDEBAR.layout, name: 'Other' } };
    fireEvent.change(select, { target: { value: '' } });
    await screen.findByText(/comes from the Other layout/);
    sidebar = HOME_SIDEBAR;
    expect(writes()).toEqual([
      ['PUT', '/editor/entries/page/pg_home', { ...HOME_PAGE.fields, layout: '' }],
    ]);
    expect(document.querySelector('.page-document').editor).toBe(editor);
    expect(screen.getByText('Unsaved changes')).toBeDefined();
  });

  it('closes on Escape and returns focus to its button', async () => {
    const trigger = await openMenu();
    fireEvent.keyDown(screen.getByLabelText('Layout'), { key: 'Escape' });
    expect(screen.queryByText('Edit layout')).toBeNull();
    expect(document.activeElement).toBe(trigger);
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

  it('shows the hint only on the blank line with the cursor', async () => {
    const editor = await openHome();
    const hints = () =>
      [...document.querySelectorAll('.page-document > p')].map((p) =>
        p.classList.contains('is-empty') ? p.dataset.placeholder : null,
      );
    const hint = 'Press / to insert blocks';
    const end = () => editor.state.doc.content.size - 1;
    act(() => editor.commands.setTextSelection(1));
    expect(hints()).toEqual([hint, null, null]);
    act(() => editor.commands.setTextSelection(end()));
    expect(hints()).toEqual([null, null, hint]);
    // Within a group of blank lines, too.
    act(() => editor.commands.splitBlock());
    expect(hints()).toEqual([null, null, null, hint]);
    act(() => editor.commands.setTextSelection(end() - 2));
    expect(hints()).toEqual([null, null, hint, null]);
    act(() => editor.commands.insertContent('Hello'));
    expect(hints()).toEqual([null, null, null, null]);
    expect(editor.getHTML()).not.toContain('insert blocks');
  });

  it('names an empty heading by its level, wherever the cursor is', async () => {
    const editor = await openHome();
    act(() => editor.chain().setTextSelection(1).toggleHeading({ level: 2 }).run());
    const heading = () => document.querySelector('.page-document > :is(h2, h3)');
    expect(heading().dataset.placeholder).toBe('Heading 2');
    act(() => editor.chain().toggleHeading({ level: 3 }).run());
    act(() => editor.commands.setTextSelection(editor.state.doc.content.size - 1));
    expect(heading().dataset.placeholder).toBe('Heading 3');
    expect(heading().classList.contains('is-empty')).toBe(true);
    act(() => editor.commands.insertContentAt(1, 'Hello'));
    expect(heading().classList.contains('is-empty')).toBe(false);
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
        { body: '<p>Hi! This site is powered by a homegrown CMS.</p>' },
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

  describe('links to headings of the page', () => {
    const { body } = HOME_PAGE.fields;
    const { fields: intro } = BLOCKS.blk_intro;
    const target = { block: 'blk_intro', index: 0, count: 1, text: 'About us' };
    const leadsTo = () => screen.getByRole('textbox', { name: /Leads to/ });
    const gone = /The heading "About us" is no longer on this page/;

    beforeEach(() => {
      BLOCKS.blk_intro.fields = { body: '<h2>About us</h2><p>Text</p>' };
      BLOCKS.blk_banner = {
        id: 'blk_banner',
        content_type_id: 'ct_section-banner',
        status: 'approved',
        ...revs,
        fields: { title: 'Advising', links: [{ url: target }] },
      };
      HOME_PAGE.fields.body = [{ row: [{ blockId: 'blk_banner', span: 12 }] }, ...body];
    });
    afterEach(() => {
      HOME_PAGE.fields.body = body;
      BLOCKS.blk_intro.fields = intro;
      delete BLOCKS.blk_banner;
    });

    /** Open the link, whose row is named by the heading, because it has no text of its own. */
    async function openLink(heading) {
      fireEvent.click(await screen.findByRole('button', { name: heading, expanded: false }));
      await waitFor(() => expect(leadsTo().value).toBe(heading));
    }
    /** Replace the text of the heading, or with null take the heading away. */
    function setHeading(editor, text) {
      let from;
      let size;
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === 'heading') [from, size] = [pos, node.nodeSize];
      });
      act(() => {
        if (text === null) editor.commands.deleteRange({ from, to: from + size });
        else editor.commands.insertContentAt({ from: from + 1, to: from + size - 1 }, text);
      });
    }

    it('follow a heading that is renamed', async () => {
      const editor = await openHome();
      setHeading(editor, 'Who we are');
      await openLink('Who we are');
      save();
      await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
      const banner = writes().find(([, url]) => url.endsWith('/blk_banner'));
      expect(banner[2].links).toEqual([{ url: { ...target, text: 'Who we are' } }]);
    });

    it('are an error once the heading is gone', async () => {
      const editor = await openHome();
      expect(screen.queryAllByText(gone)).toEqual([]);
      setHeading(editor, null);
      fireEvent.pointerDown(document.body);
      await waitFor(() => expect(screen.getAllByText(gone).length).toBeGreaterThan(0));
    });

    it('can lead to text that was never saved, which is saved first', async () => {
      const editor = await openHome();
      act(() => {
        editor.commands.insertContentAt(editor.state.doc.content.size - 1, '<h2>New part</h2>');
      });
      await openLink('About us');
      fireEvent.click(leadsTo());
      const option = await screen.findByRole('option', { name: /New part/ });
      expect(screen.getByText('Headings on this page')).toBeDefined();
      fireEvent.click(option);
      expect(leadsTo().value).toBe('New part');
      save();
      await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
      const urls = writes().map(([, url]) => url.split('/').at(-1));
      expect(urls.indexOf('rich-text-section')).toBeLessThan(urls.indexOf('blk_banner'));
      const banner = writes().find(([, url]) => url.endsWith('/blk_banner'));
      expect(banner[2].links[0].url).toEqual({ block: 'blk_new', index: 0, count: 1, text: 'New part' });
    });
  });

  describe('errors', () => {
    const REQUIRED = 'Required field is missing';
    const headline = () => screen.getAllByRole('textbox', { name: /Headline/ }).at(-1);
    /** Clear the headline of the last block, with the focus in it. */
    async function clearHeadline() {
      await openHome();
      expect(headline().value).toBe('Want to know who builds this?');
      fireEvent.focusIn(headline());
      fireEvent.change(headline(), { target: { value: '' } });
    }
    const leave = () => fireEvent.pointerDown(document.body);

    it('shows none while the block is being edited, and all once it is left', async () => {
      await clearHeadline();
      expect(screen.queryByText(REQUIRED)).toBeNull();
      leave();
      expect(screen.getByText(REQUIRED)).toBeDefined();
      expect(screen.getByText('1 error')).toBeDefined(); // in the header of the block
    });

    it('stay in view while they are corrected, and go away at once', async () => {
      await clearHeadline();
      leave();
      fireEvent.focusIn(headline());
      expect(screen.getByText(REQUIRED)).toBeDefined();
      fireEvent.change(headline(), { target: { value: 'New' } });
      expect(screen.queryByText(REQUIRED)).toBeNull();
    });

    it('shows none in a block that was just added, until it is left', async () => {
      await openHome();
      fireEvent.click(screen.getByRole('button', { name: 'Add Block' }));
      const picker = within(await screen.findByRole('dialog'));
      fireEvent.click(picker.getByRole('button', { name: /Call to Action/ }));
      await waitFor(() => expect(headline().value).toBe(''));
      expect(screen.queryByText(REQUIRED)).toBeNull();
      fireEvent.focusIn(headline());
      expect(screen.queryByText(REQUIRED)).toBeNull();
      leave();
      expect(screen.getAllByText(REQUIRED).length).toBeGreaterThan(0);
    });

    it('count a list that nothing was added to', async () => {
      await openHome();
      fireEvent.click(screen.getByRole('button', { name: 'Add Block' }));
      const picker = within(await screen.findByRole('dialog'));
      fireEvent.click(picker.getByRole('button', { name: /Accordion/ }));
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Add item' })).toHaveLength(2));
      expect(screen.queryByText('Must have at least 1 item')).toBeNull();
      leave();
      expect(screen.getByText('Must have at least 1 item')).toBeDefined();
    });

    it('are saved, also while they are not shown yet', async () => {
      await clearHeadline();
      save();
      await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
      expect(writes()[0][2].headline.text ?? writes()[0][2].headline).toBe('');
      expect(screen.getByText('Modified')).toBeDefined();
      leave();
      expect(screen.getByText('Modified, 1 error')).toBeDefined();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('all show when publishing is refused, with a message until they are corrected', async () => {
      await clearHeadline();
      save();
      await waitFor(() => expect(screen.getByText('Modified')).toBeDefined());
      const message = 'Some blocks have errors and the page was not published';
      const respond = api.getMockImplementation();
      // Only publishing: a request from the save before may still be under way.
      api.mockImplementation(async (url, options) => {
        if (url.endsWith('/approve')) throw Object.assign(new Error(message), { fields: {} });
        return respond(url, options);
      });
      try {
        fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
        await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(message));
        expect(screen.getByText(REQUIRED)).toBeDefined();
        fireEvent.change(headline(), { target: { value: 'New' } });
        await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      } finally {
        api.mockImplementation(respond);
      }
    });

    it('of a block that is live already do not count', async () => {
      const { fields } = BLOCKS.blk_cta;
      BLOCKS.blk_cta.fields = { ...fields, headline: '' };
      try {
        await openHome();
        expect(screen.queryByText(REQUIRED)).toBeNull();
        expect(screen.getByText('Published')).toBeDefined();
      } finally {
        BLOCKS.blk_cta.fields = fields;
      }
    });
  });

  it('opens the preview in a new tab with Cmd or Ctrl', async () => {
    await openHome();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const button = screen.getByRole('button', { name: 'Preview' });
    fireEvent.click(button, { metaKey: true });
    fireEvent.click(button, { ctrlKey: true });
    expect(open.mock.calls).toEqual(Array(2).fill(['/preview/page/pg_home', '_blank', 'noopener']));
    expect(button.getAttribute('aria-pressed')).toBe('false');
    open.mockRestore();
  });

  it('marks the whole page modified when a block is saved, until it is approved', async () => {
    const editor = await openHome();
    const approve = () => screen.getByRole('button', { name: 'Publish' });
    expect(screen.getAllByText('Published')).toHaveLength(1); // no block shows one
    expect(approve().disabled).toBe(true);

    act(() => editor.commands.insertContentAt(4, 'Hi! '));
    save();
    await waitFor(() => expect(screen.getByText('Modified')).toBeDefined());
    await waitFor(() => expect(approve().disabled).toBe(false));

    savedPage = HOME_PAGE;
    fireEvent.click(approve());
    await waitFor(() => expect(screen.getByText('Published')).toBeDefined());
    expect(approve().disabled).toBe(true);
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

describe('the sidebar of a page', () => {
  const LINKS = {
    id: 'blk_links',
    content_type_id: 'ct_related-links',
    status: 'approved',
    ...revs,
    fields: { title: 'Our section' },
  };
  const sidebarRows = [{ row: [{ blockId: 'blk_links', span: 12 }] }];
  const original = HOME_PAGE.fields;
  const own = (blocks = []) => ({ page: { id: 'pg_home', title: 'Home' }, blocks });
  const fromTop = { page: { id: 'pg_top', title: 'Top' }, blocks: [LINKS] };
  const menu = {
    id: 'pg_top',
    label: 'Top',
    items: [{ id: 'pg_home', label: 'Home', current: true, items: [{ id: 'x', label: 'Below' }] }],
  };
  const inherited = {
    ...HOME_SIDEBAR,
    parent: { id: 'pg_top', title: 'Top' },
    menu,
    parts: [fromTop, own()],
  };
  beforeEach(() => {
    BLOCKS.blk_links = LINKS;
  });
  afterEach(() => {
    HOME_PAGE.fields = original;
    sidebar = HOME_SIDEBAR;
    delete BLOCKS.blk_links;
  });

  const onScreen = (value) => waitFor(() => expect(screen.getByDisplayValue(value)).toBeDefined());
  const openMenu = async () => {
    const trigger = await screen.findByRole('button', { name: /^Page settings/ });
    await act(async () => fireEvent.click(trigger));
    return trigger;
  };
  const radio = (name) => screen.getByRole('radio', { name });

  it('is chosen in the page settings, and its link saves the page before opening it', async () => {
    renderHome();
    await onScreen('Welcome to My CMS');
    const { editor } = document.querySelector('.page-document');
    act(() => editor.commands.deleteRange({ from: 2, to: 3 })); // the hero
    await openMenu();
    expect(radio('Section navigation').checked).toBe(true);
    expect(screen.queryByRole('switch', { name: /^Same as/ })).toBeNull(); // no page above
    sidebar = { ...HOME_SIDEBAR, type: 'content' };
    await act(async () => fireEvent.click(radio('Own content only')));
    await waitFor(() => expect(radio('Own content only').checked).toBe(true));
    expect(screen.getByText('Unsaved changes')).toBeDefined();
    fireEvent.click(screen.getByRole('link', { name: 'Edit sidebar' }));

    await screen.findByRole('heading', { name: 'Home sidebar' });
    expect(router.state.location.pathname).toBe('/pages/pg_home/sidebar');
    const [choice, page, ...rest] = writes();
    expect(choice[2]).toEqual({ ...original, sidebarType: 'content' });
    // Saving the document must not undo the choice.
    expect(page[2]).toEqual({ ...original, sidebarType: 'content', body: original.body.slice(1) });
    expect(rest).toEqual([]);

    // The same editor, empty, with the sidebar's own blocks to pick from.
    const content = await screen.findByLabelText('Sidebar content');
    expect(content.querySelector('p').dataset.placeholder).toBe('Press / to insert blocks');
    fireEvent.click(screen.getByRole('button', { name: 'Add Block' }));
    expect(screen.getByRole('button', { name: /^Related Links/ })).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Hero Banner/ })).toBeNull();
  });

  it('saves to the sidebar only, and is approved with the page', async () => {
    HOME_PAGE.fields = { ...original, sidebar: sidebarRows };
    renderHome({ at: '/pages/pg_home/sidebar' });
    await onScreen('Our section');
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    const { editor } = document.querySelector('.page-document');
    act(() => {
      editor.commands.insertContentAt(editor.state.doc.content.size - 1, 'Call us');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).toBeNull());
    expect(writes()).toEqual([
      ['POST', '/editor/entries/rich-text-section', { body: '<p>Call us</p>' }],
      [
        'PUT',
        '/editor/entries/page/pg_home',
        {
          ...original,
          sidebar: [...sidebarRows, { row: [{ blockId: 'blk_new', span: 12 }] }],
        },
      ],
    ]);
  });

  it('keeps the content of a page that shows no sidebar', async () => {
    HOME_PAGE.fields = { ...original, sidebarType: 'none', sidebar: sidebarRows };
    sidebar = { ...HOME_SIDEBAR, type: 'none', parts: [] };
    renderHome({ at: '/pages/pg_home/sidebar' });
    await onScreen('Our section');
    await screen.findByText(/This page shows no sidebar/);
    expect(screen.getByDisplayValue('Our section').closest('[inert]')).not.toBeNull();
  });

  it('says what comes from the page above, and goes back to the default of the layout', async () => {
    sidebar = inherited;
    renderHome();
    await openMenu();
    const same = () => screen.getByRole('switch', { name: 'Same as Top' });
    expect(same().getAttribute('aria-checked')).toBe('true');
    expect(radio('No sidebar').disabled).toBe(true);
    expect(screen.getByText('Set by the Main layout.')).toBeDefined();
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Section navigationBuilt from the pages in Top',
      'Our sectionFrom TopEdit',
      'Nothing added yetOn this pageEdit',
    ]);
    const link = screen.getByRole('link', { name: 'Edit sidebar of Top' });
    expect(link.getAttribute('href')).toBe('/pages/pg_top/sidebar');

    // Off starts from what the page shows.
    await act(async () => fireEvent.click(same()));
    await waitFor(() => expect(radio('Section navigation').disabled).toBe(false));
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Use the default of the Main layout' })),
    );
    expect(writes().map(([, , fields]) => fields.sidebarType)).toEqual(['menu', '']);
  });

  it('shows the parts from elsewhere above its own content', async () => {
    sidebar = inherited;
    renderHome({ at: '/pages/pg_home/sidebar' });
    const section = await screen.findByRole('region', { name: 'Section navigation' });
    expect(section.textContent).toContain('TopHomeBelow');
    expect(screen.getByRole('region', { name: 'From Top' }).textContent).toContain('Our section');
    expect(document.querySelector('.page-document').contains(section)).toBe(false);
  });
});

describe('a page of a department', () => {
  const HOME = { id: 'pg_home', title: 'Home' };
  const ABOVE = { id: 'pg_admission', title: 'Admission' };
  const department = { page: ABOVE, name: 'Admission', items: 7, byLayout: true };
  afterEach(() => {
    sidebar = HOME_SIDEBAR;
    delete HOME_PAGE.fields.departmentMenu;
    HOME_PAGE.fields.layout = 'lay_main';
  });

  it('says where its layout, name and menu come from, and can have its own', async () => {
    HOME_PAGE.fields.layout = '';
    sidebar = {
      ...HOME_SIDEBAR,
      parent: ABOVE,
      inherited: { layout: 'Department', from: ABOVE, levels: 2 },
      department,
    };
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Page settings' }));
    await screen.findByRole('option', { name: 'Same as the page above (Department)' });
    screen.getByText('Comes from Admission, 2 levels up.');
    screen.getByText('Name and menu from Admission, 7 menu items');
    fireEvent.click(screen.getByRole('switch', { name: 'Own name and menu' }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(api.mock.calls.find(([, o]) => o?.method)[1].body.fields.departmentStart).toBe(true);
  });

  it('turns off breadcrumbs that the page has by itself', async () => {
    sidebar = { ...HOME_SIDEBAR, breadcrumbs: true };
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Page settings' }));
    const toggle = await screen.findByRole('switch', { name: 'Show breadcrumbs' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(api.mock.calls.find(([, o]) => o?.method)[1].body.fields.breadcrumbs).toBe(false);
  });

  it('saves the description for search engines when leaving the field', async () => {
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Page settings' }));
    const field = await screen.findByRole('textbox', { name: /^Description/ });
    fireEvent.change(field, { target: { value: ' What we offer ' } });
    expect(writes()).toHaveLength(0);
    fireEvent.blur(field);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(api.mock.calls.find(([, o]) => o?.method)[1].body.fields.summary).toBe('What we offer');
  });

  it('hides the title that the page shows by itself', async () => {
    sidebar = { ...HOME_SIDEBAR, showTitle: true, breadcrumbs: null };
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Page settings' }));
    const toggle = await screen.findByRole('switch', { name: 'Show title' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('switch', { name: 'Show breadcrumbs' })).toBeNull();
    fireEvent.click(toggle);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(api.mock.calls.find(([, o]) => o?.method)[1].body.fields.showTitle).toBe(false);
  });

  it('has no switch on the page that brings in the layout', async () => {
    sidebar = { ...HOME_SIDEBAR, department: { ...department, page: HOME, items: 1 } };
    renderHome();
    fireEvent.click(await screen.findByRole('button', { name: 'Page settings' }));
    await screen.findByText('Name and menu of this page, 1 menu item');
    expect(screen.queryByRole('switch', { name: 'Own name and menu' })).toBeNull();
  });

  it('edits the details on a screen of their own, with the pages of the menu by name', async () => {
    HOME_PAGE.fields.departmentMenu = [{ page: 'pg_visits', showBelow: true }];
    sidebar = { ...HOME_SIDEBAR, department: { ...department, page: HOME } };
    renderHome({ at: '/pages/pg_home/department' });
    await screen.findByRole('heading', { name: 'Home department details' });
    await screen.findByRole('button', { name: 'Visits' });
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();

    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Start' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    const { fields } = api.mock.calls.find(([, o]) => o?.method)[1].body;
    expect(fields.departmentName).toBe('Start');
    expect(fields.body).toEqual(HOME_PAGE.fields.body);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('deleting a page', () => {
  it('says how many pages go with it, and tells the server', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const child = { entry_type: 'page', children: [] };
    const pageMap = {
      pg_home: { id: 'pg_home', children: [{ ...child, children: [child] }, { entry_type: 'link' }] },
    };
    renderHome({ pageMap });
    fireEvent.click(await screen.findByRole('button', { name: 'More options' }));
    api.mockImplementationOnce(async () => {
      throw new Error('Refused');
    });
    await act(async () => fireEvent.click(screen.getByText('Delete')));
    expect(confirm.mock.calls[0][0]).toContain('Delete "Home" and the 2 pages below it?');
    expect(api).toHaveBeenLastCalledWith('/editor/entries/page/pg_home?pagesBelow=2', {
      method: 'DELETE',
    });
    expect(alert).toHaveBeenCalledWith('Refused');
    confirm.mockRestore();
    alert.mockRestore();
  });
});

describe('a page in the section navigation', () => {
  const pressSwitch = async (name) => {
    const toggle = screen.getByRole('switch', { name });
    await act(async () => fireEvent.click(toggle));
    return writes().at(-1)[2];
  };
  const top = { id: 'pg_top', children: [], fields: { title: 'Top', sectionMenu: true } };
  const note = () => screen.queryByText('Not in navigation');
  const openSettings = async () => {
    const trigger = await screen.findByRole('button', { name: 'Page settings' });
    await act(async () => fireEvent.click(trigger));
  };

  afterEach(() => delete HOME_PAGE.parent_id);

  it('can be hidden, which its title line says, and start its own', async () => {
    HOME_PAGE.parent_id = 'pg_top';
    renderHome({ pageMap: { pg_top: top } });
    await openSettings();
    expect(note()).toBeNull();
    expect(screen.getByLabelText('Name in the navigation')).toBeDefined();

    expect(await pressSwitch('Show in the Top navigation')).toMatchObject({
      title: 'Home',
      hideFromMenu: true,
    });
    expect(note()).not.toBeNull();
    expect(screen.queryByLabelText('Name in the navigation')).toBeNull();
    expect(await pressSwitch('Start new navigation from this page')).toMatchObject({
      hideFromMenu: true,
      sectionMenu: true,
    });
  });

  it('says so when a page above hides it', async () => {
    HOME_PAGE.parent_id = 'pg_stories';
    const stories = {
      id: 'pg_stories',
      parent_id: 'pg_top',
      children: [],
      fields: { title: 'Stories', hideFromMenu: true },
    };
    renderHome({ pageMap: { pg_top: top, pg_stories: stories } });
    await openSettings();
    expect(note()).not.toBeNull();
    expect(screen.getByText('Not shown now, because Stories above it is hidden.')).toBeDefined();
  });

  it('has no such settings outside of a section', async () => {
    renderHome();
    await openSettings();
    expect(note()).toBeNull();
    expect(screen.queryByRole('switch', { name: /^Show in/ })).toBeNull();
  });
});

describe('the menu with more options', () => {
  // Its own buttons only, not the rest of the screen.
  const labels = () => {
    const menu = screen.getByRole('button', { name: 'More options' }).parentElement;
    return within(menu)
      .getAllByRole('button')
      .map((button) => button.textContent)
      .filter(Boolean);
  };
  const open = async () =>
    fireEvent.click(await screen.findByRole('button', { name: 'More options' }));

  afterEach(() => {
    auth.user.role = 'admin';
  });

  it('offers each role only what it may do, and viewers nothing', async () => {
    const admin = renderHome();
    await open();
    expect(labels()).toEqual(['Add subsection', 'Delete']);
    admin.unmount();
    auth.user.role = 'contributor';
    const contributor = renderHome();
    await open();
    expect(labels()).toEqual(['Add subsection']);
    contributor.unmount();
    auth.user.role = 'viewer';
    renderHome();
    await screen.findByRole('button', { name: 'Page settings' });
    expect(screen.queryByRole('button', { name: 'More options' })).toBeNull();
  });
});

describe('pasting a table into the text', () => {
  const paste = async (html) => {
    const { container } = renderHome();
    await screen.findByDisplayValue('Welcome to My CMS');
    const text = [...container.querySelectorAll('.ProseMirror p')].find((p) => p.textContent.includes('homegrown'));
    const view = container.querySelector('.ProseMirror').editor.view;
    await act(async () => {
      view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(view.posAtDOM(text, 0)))));
      view.pasteHTML(html);
    });
    return container;
  };
  const click = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

  it('makes a table block of values', async () => {
    await paste('<table><tr><td>Program</td><td>Units</td></tr><tr><td>Arts</td><td>175</td></tr></table>');
    expect((await screen.findByRole('textbox', { name: 'Arts, Units' })).value).toBe('175');
    expect(screen.queryByRole('button', { name: 'Make it a table' })).toBeNull();
  });

  it('makes lists of names, which can still become a table', async () => {
    const container = await paste(
      '<table><tr><td><p>Ann</p><p>Bo</p></td><td><p>Cy</p><p>Di</p></td></tr></table>',
    );
    expect(await screen.findByText('Pasted as lists with columns')).toBeDefined();
    expect(container.querySelectorAll('.ProseMirror ul.list-columns-3 li')).toHaveLength(4);
    await click('Make it a table');
    expect(await screen.findByRole('textbox', { name: 'Heading of column 1' })).toBeDefined();
    expect(container.querySelector('.ProseMirror ul.list-columns-3')).toBeNull();
    expect(container.textContent).toContain('homegrown');
    expect(screen.queryByText('Pasted as lists with columns')).toBeNull();
  });
});

describe("a block's menu", () => {
  // Tiptap draws its blocks a moment after the event.
  const click = (button) => act(async () => fireEvent.click(button));
  const openMenu = async () =>
    click(await screen.findByRole('button', { name: 'Options for Hero Banner' }));
  const heroMenu = () => screen.queryByRole('button', { name: 'Options for Hero Banner' });

  it('removes the block and offers to undo it until the next edit', async () => {
    renderHome();
    await openMenu();
    await click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(heroMenu()).toBeNull());
    expect(screen.getByText('Hero Banner removed')).toBeDefined();
    await click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(heroMenu()).not.toBeNull());
    expect(screen.queryByText('Hero Banner removed')).toBeNull();
  });

  it('starts the full width at a block of a page with a sidebar, which is saved with the page', async () => {
    const ctaMenu = async () =>
      click(await screen.findByRole('button', { name: /^Options for Call to Action/ }));
    const item = (name) => screen.queryByRole('button', { name });
    const { unmount } = renderHome();
    await ctaMenu();
    expect(item('Remove')).not.toBeNull();
    expect(item('Full width from here')).toBeNull(); // no sidebar
    unmount();

    sidebar = { ...HOME_SIDEBAR, hasColumn: true };
    try {
      renderHome();
      await ctaMenu();
      await waitFor(() => expect(item('Full width from here')).not.toBeNull());
      await click(item('Full width from here'));
      expect(item('Options for Full width line')).not.toBeNull();
      await click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(writes()).toHaveLength(1));
      expect(writes()[0][2].body.map((row) => row.fullWidth)).toEqual([undefined, undefined, true]);
      await ctaMenu();
      await click(item('End full width'));
      expect(item('Options for Full width line')).toBeNull();
    } finally {
      sidebar = HOME_SIDEBAR;
    }
  });

  it('stays open while moving, and knows where the page ends', async () => {
    renderHome();
    await openMenu();
    const item = (name) => screen.getByRole('button', { name });
    expect(item('Move up').getAttribute('aria-disabled')).toBe('true');
    await click(item('Move down'));
    await waitFor(() => expect(item('Move up').getAttribute('aria-disabled')).toBe('false'));
    await click(item('Move down'));
    await waitFor(() => expect(item('Move down').getAttribute('aria-disabled')).toBe('true'));
  });

  // Regression: the block faded, and stayed so.
  it('ignores a drag that selecting text in a field starts', async () => {
    renderHome();
    const dots = await screen.findByRole('button', { name: 'Options for Hero Banner' });
    const card = dots.closest('[data-row]');
    fireEvent.dragStart(dots.closest('[draggable]'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(card.className).not.toContain('opacity-45');
  });
});

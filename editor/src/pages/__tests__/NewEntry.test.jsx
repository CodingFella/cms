// editor/src/pages/__tests__/NewEntry.test.jsx
// Adding a page or link: from the page tree, by its title, and what is left when cancelled.

import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AuthContext } from '@/contexts/AuthContext';
import EditorLayout from '@/pages/EditorLayout';
import NewEntry from '@/pages/NewEntry';

const page = (id, parent, title, path) => ({
  id,
  entry_type: 'page',
  parent_id: parent,
  path,
  approved_revision_id: `rev_${id}`,
  fields: { title },
});

const TYPES = [
  {
    id: 'ct_link',
    name: 'link',
    schema: {
      entryType: 'link',
      fields: { label: { label: 'Label', maxLength: 80 }, url: { label: 'URL', required: true } },
    },
  },
];

let tree;
const api = vi.fn(async (url, { method, body } = {}) => {
  if (url === '/editor/types') return { data: TYPES };
  if (url === '/editor/entries/layout') return { data: [] };
  if (url === '/editor/tree') return { data: structuredClone(tree) };
  if (method === 'POST' && url === '/editor/entries/page') {
    const { title, parent = null } = body.fields;
    tree.push({ ...page('created', parent, title), approved_revision_id: null });
    return { data: tree.at(-1) };
  }
  if (method === 'POST' && url === '/editor/entries/link') {
    tree.push({ ...page('added', body.fields.parent), entry_type: 'link', fields: body.fields });
    return { data: tree.at(-1) };
  }
  throw new Error(`Unexpected request: ${url}`);
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

beforeEach(() => {
  api.mockClear();
  tree = [
    page('top', null, 'Top', '/top'),
    page('one', 'top', 'One', '/top/one'),
    page('two', null, 'Two', '/two'),
  ];
});

async function show(role = 'contributor') {
  const router = createMemoryRouter(
    [
      {
        element: <EditorLayout />,
        children: [
          { path: '/pages/new', element: <NewEntry /> },
          { path: '/links/:id', element: <p>Link screen</p> },
          { path: '/pages/:id?', element: <p>Page screen</p> },
        ],
      },
    ],
    { initialEntries: ['/pages/two'] },
  );
  render(
    <AuthContext.Provider value={{ user: { role }, logout: vi.fn() }}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  await screen.findByRole('link', { name: 'Two' });
  return router;
}
const nav = () => within(screen.getByRole('navigation', { name: 'Main' }));
const click = (element) => act(async () => fireEvent.click(element));
const add = (name) => click(nav().getByRole('link', { name }));
const titleInput = () => screen.getByRole('textbox', { name: 'Title' });
const type = (value) => fireEvent.change(titleInput(), { target: { value } });
const created = () => api.mock.calls.filter(([, options]) => options?.method === 'POST');

describe('a new page', () => {
  it('shows in the tree and gets its URL while the title is typed, but is not created', async () => {
    await show();
    await add('Add subsection to Top');
    expect(document.activeElement).toBe(titleInput());
    // Its place shows, though the branch was closed.
    expect(nav().getByRole('link', { name: 'One' })).toBeDefined();
    expect(nav().getByRole('link', { name: /^Untitled/ })).toBeDefined();
    type('Awards & Prizes');
    expect(nav().getByRole('link', { name: /^Awards & Prizes/ })).toBeDefined();
    expect(screen.getByText('/top/awards-and-prizes')).toBeDefined();
    expect(created()).toEqual([]);
  });

  it('is created below the page, opened, and not returned to with Back', async () => {
    const router = await show();
    await add('Add subsection to Top');
    type(' Awards ');
    await act(async () => fireEvent.submit(titleInput().form));
    expect(created()[0][1].body).toEqual({ fields: { title: 'Awards', body: [], parent: 'top' } });
    expect(router.state.location.pathname).toBe('/pages/created');
    expect(nav().getAllByRole('link', { name: /^Awards/ })).toHaveLength(1);
    await act(async () => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/pages/two');
  });

  it('can be on the top level', async () => {
    await show();
    await add('Add section');
    type('Visit');
    await click(screen.getByRole('button', { name: 'Create page' }));
    expect(created()[0][1].body).toEqual({ fields: { title: 'Visit', body: [] } });
  });

  it('keeps the title when another place is chosen, and Escape goes back to the open page', async () => {
    const router = await show();
    await add('Add subsection to Top');
    type('Awards');
    await add('Add subsection to Two');
    expect(screen.getByText('/two/awards')).toBeDefined();
    expect(document.activeElement).toBe(titleInput());
    await act(async () => fireEvent.keyDown(titleInput(), { key: 'Escape' }));
    expect(router.state.location.pathname).toBe('/pages/two');
    expect(created()).toEqual([]);
    await add('Add section');
    expect(titleInput().value).toBe('');
  });

  it('needs a title, and says why the server refused one', async () => {
    const router = await show();
    await add('Add section');
    type('  ');
    expect(screen.getByRole('button', { name: 'Create page' }).disabled).toBe(true);
    await act(async () => fireEvent.submit(titleInput().form));
    expect(created()).toEqual([]);
    type('Two');
    api.mockImplementationOnce(async () => {
      throw new Error('Another page in the same place already has that URL');
    });
    await act(async () => fireEvent.submit(titleInput().form));
    expect(screen.getByRole('alert').textContent).toMatch(/already has that URL/);
    expect(titleInput().value).toBe('Two');
    expect(router.state.location.pathname).toBe('/pages/new');
  });

  it('is not offered to viewers', async () => {
    const router = await show('viewer');
    expect(nav().queryByRole('link', { name: 'Add section' })).toBeNull();
    expect(nav().queryByRole('link', { name: /^Add subsection/ })).toBeNull();
    await act(async () => router.navigate('/pages/new'));
    expect(router.state.location.pathname).toBe('/pages');
  });
});

describe('a new link', () => {
  const choose = (name) => click(screen.getByRole('radio', { name }));
  const label = () => screen.getByRole('textbox', { name: 'Label' });
  const urlInput = () => screen.getByRole('textbox', { name: /^URL/ });

  it('keeps the title, and is created once it has a URL too', async () => {
    const router = await show();
    await add('Add subsection to Top');
    expect(screen.getByRole('radio', { name: 'Page' }).checked).toBe(true);
    type('Calendar');
    await choose('Link');
    expect(label().value).toBe('Calendar');
    expect(within(nav().getByRole('link', { name: /^Calendar/ })).getByLabelText('Link')).toBeDefined();
    const button = screen.getByRole('button', { name: 'Create link' });
    expect(button.disabled).toBe(true);
    // Enter goes on to what is missing.
    fireEvent.keyDown(label(), { key: 'Enter' });
    expect(document.activeElement).toBe(urlInput());
    fireEvent.change(urlInput(), { target: { value: ' /calendar ' } });
    await click(button);
    expect(created().map(([url, { body }]) => [url, body])).toEqual([
      ['/editor/entries/link', { fields: { label: 'Calendar', url: '/calendar', parent: 'top' } }],
    ]);
    expect(router.state.location.pathname).toBe('/links/added');
  });

  it('is not offered on the top level, where it would show nowhere', async () => {
    await show();
    await add('Add subsection to Top');
    await choose('Link');
    await add('Add section');
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('button', { name: 'Create page' })).toBeDefined();
  });

  it('starts as a page again the next time', async () => {
    await show();
    await add('Add subsection to Top');
    await choose('Link');
    await click(screen.getByRole('button', { name: 'Cancel' }));
    await add('Add subsection to Two');
    expect(screen.getByRole('radio', { name: 'Page' }).checked).toBe(true);
  });
});

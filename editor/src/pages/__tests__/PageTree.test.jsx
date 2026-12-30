// editor/src/pages/__tests__/PageTree.test.jsx
// The page tree in the nav, the order of its pages, and its links.

import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'fs';
import { AuthContext } from '@/contexts/AuthContext';
import EditorLayout from '@/pages/EditorLayout';
import LinkEditor from '@/pages/LinkEditor';

const schemaFor = (name) =>
  JSON.parse(readFileSync(`${import.meta.dirname}/../../../../content-types/${name}/schema.json`, 'utf8'));
const TYPES = ['page', 'layout', 'link'].map((name) => ({
  id: `ct_${name}`,
  name,
  schema: schemaFor(name),
}));

const entry = (type, id, parent, fields) => ({
  id,
  entry_type: type,
  content_type_id: `ct_${type}`,
  parent_id: parent,
  status: 'approved',
  approved_revision_id: `rev_${id}`,
  updated_at: '2026-08-13T00:00:00.000Z',
  fields,
});

let tree;
const api = vi.fn(async (url, { method = 'GET', body } = {}) => {
  if (url === '/editor/types') return { data: TYPES };
  if (url === '/editor/entries/layout') return { data: [] };
  if (url === '/editor/tree') return { data: structuredClone(tree) };
  if (url === '/editor/tree/order') {
    tree = [
      ...tree.filter(({ id }) => !body.ids.includes(id)),
      ...body.ids.map((id) => tree.find((item) => item.id === id)),
    ];
    return null;
  }
  const link = tree.find(({ id }) => url.startsWith(`/editor/entries/link/${id}`));
  if (!link) throw new Error(`Unexpected request: ${url}`);
  if (method === 'PUT') Object.assign(link, { fields: body.fields, status: 'pending', unpublished_changes: true });
  if (url.endsWith('/approve')) Object.assign(link, { status: 'approved', unpublished_changes: false });
  return { data: { ...link } };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

beforeEach(() => {
  api.mockClear();
  tree = [
    entry('page', 'top', null, { title: 'Top', sectionMenu: true }),
    entry('page', 'one', 'top', { title: 'One' }),
    entry('link', 'cal', 'top', { label: 'Calendar', url: '/cal' }),
    entry('page', 'two', 'top', { title: 'Two' }),
  ];
});

async function show(role = 'editor') {
  const router = createMemoryRouter(
    [{ element: <EditorLayout />, children: [{ path: '/links/:id', element: <LinkEditor /> }] }],
    { initialEntries: ['/links/cal'] },
  );
  render(
    <AuthContext.Provider value={{ user: { role }, logout: vi.fn() }}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  await screen.findByLabelText(/^Label/);
  await within(screen.getAllByRole('navigation')[0]).findByRole('link', { name: /Calendar/ });
}
const shown = () =>
  within(screen.getAllByRole('navigation')[0])
    .getAllByRole('link')
    .map((a) => a.textContent)
    .filter((text) => /^(One|Two|Calendar|Agenda)/.test(text));
const press = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));
const orders = () => api.mock.calls.filter(([url]) => url === '/editor/tree/order');

describe('the page tree', () => {
  it('lists links among the pages, and opens them on a screen of their own', async () => {
    await show();
    expect(shown()).toEqual(['One', 'Calendar', 'Two']);
    const link = within(screen.getAllByRole('navigation')[0]).getByRole('link', { name: /Calendar/ });
    expect(link.getAttribute('href')).toBe('/links/cal');
    expect(screen.getByText('A link in the Top navigation')).toBeDefined();
  });

  it('moves an item by button, and stops at the end', async () => {
    await show();
    expect(screen.getByText('2 of 3')).toBeDefined();
    await press('Move down');
    expect(orders()[0][1].body).toEqual({ parentId: 'top', ids: ['one', 'two', 'cal'] });
    expect(shown()).toEqual(['One', 'Two', 'Calendar']);
    expect(screen.getByText('3 of 3')).toBeDefined();
    await press('Move down');
    expect(orders()).toHaveLength(1);
  });

  it('moves an item from the tree itself, by menu and by key', async () => {
    await show();
    await press('Options for Two');
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    const [inMenu] = screen.getAllByRole('button', { name: 'Move up' });
    await act(async () => fireEvent.click(inMenu));
    expect(shown()).toEqual(['One', 'Two', 'Calendar']);
    const one = within(screen.getAllByRole('navigation')[0]).getByRole('link', { name: /^One/ });
    await act(async () => fireEvent.keyDown(one, { key: 'ArrowDown', altKey: true }));
    expect(orders()[1][1].body).toEqual({ parentId: 'top', ids: ['two', 'one', 'cal'] });
  });

  it('says why an order was refused, and shows the one that counts', async () => {
    await show();
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    api.mockImplementationOnce(async () => {
      throw new Error('The pages here have changed.');
    });
    await press('Move up');
    expect(alert).toHaveBeenCalledWith('The pages here have changed.');
    await waitFor(() => expect(shown()).toEqual(['One', 'Calendar', 'Two']));
    alert.mockRestore();
  });

  it('offers no reordering or publishing to roles that may not', async () => {
    await show('contributor');
    expect(screen.queryByRole('button', { name: /^Options for/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Move up' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDefined();
  });
});

describe('a link', () => {
  it('saves what was typed before it is approved, and shows its new name', async () => {
    await show();
    expect(screen.getByRole('button', { name: 'Publish' }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/^Label/), { target: { value: 'Agenda' } });
    await press('Publish');
    const writes = api.mock.calls.filter(([, options]) => options?.method).map(([url, { method }]) => `${method} ${url}`);
    expect(writes).toEqual(['PUT /editor/entries/link/cal', 'POST /editor/entries/link/cal/approve']);
    await waitFor(() => expect(shown()).toEqual(['One', 'Agenda', 'Two']));
  });

  it("can't be approved without a URL", async () => {
    await show();
    fireEvent.change(screen.getByLabelText(/^URL/), { target: { value: ' ' } });
    expect(screen.getByRole('button', { name: 'Publish' }).disabled).toBe(true);
  });
});

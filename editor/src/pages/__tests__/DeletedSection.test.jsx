// editor/src/pages/__tests__/DeletedSection.test.jsx

import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AuthContext } from '@/contexts/AuthContext';
import DeletedSection from '@/pages/DeletedSection';

const item = (id, more) => ({
  id,
  entry_type: 'page',
  title: id,
  url: `/${id}`,
  deleted_at: '2026-08-13T00:00:00.000Z',
  pages_below: 0,
  live: false,
  restore_first: null,
  ...more,
});
let refuse;
const api = vi.fn(async (url) => {
  if (url === '/editor/deleted') {
    return { data: [item('Law', { live: true, pages_below: 2 }), item('Draft'), item('Old', { restore_first: 'Law' })] };
  }
  if (refuse) throw new Error(refuse);
  return { data: { id: url.split('/').at(-2), entry_type: 'page' } };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const refreshPages = vi.fn();
let confirm;
let router;
beforeEach(() => {
  refuse = null;
  api.mockClear();
  refreshPages.mockClear();
  confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => confirm.mockRestore());

async function show(role = 'editor') {
  router = createMemoryRouter(
    [
      {
        element: <Outlet context={{ refreshPages }} />,
        children: [
          { path: '/deleted', element: <DeletedSection /> },
          { path: '/pages/:id?', element: <p>A page</p> },
        ],
      },
    ],
    { initialEntries: ['/deleted'] },
  );
  await act(async () =>
    render(
      <AuthContext.Provider value={{ user: { role } }}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    ),
  );
}
const restore = (name) =>
  act(async () => fireEvent.click(screen.getByRole('button', { name: `Restore ${name}` })));
const restores = () => api.mock.calls.filter(([, options]) => options?.method === 'POST').map(([url]) => url);

it('warns before something goes live again, then opens it', async () => {
  await show();
  expect(screen.getByText('and 2 pages below')).toBeDefined();
  confirm.mockReturnValueOnce(false);
  await restore('Law');
  expect(confirm.mock.calls[0][0]).toContain('Restore "Law" and the 2 pages below it?');
  expect(restores()).toEqual([]);

  await restore('Law');
  expect(restores()).toEqual(['/editor/deleted/Law/restore']);
  expect(refreshPages).toHaveBeenCalled();
  expect(router.state.location.pathname).toBe('/pages/Law');
});

it('restores a draft without asking, and says why if it was refused', async () => {
  await show();
  refuse = 'Change the URL of that page first.';
  await restore('Draft');
  expect(confirm).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toBe(refuse);
  expect(router.state.location.pathname).toBe('/deleted');
});

it('names the page to restore first', async () => {
  await show();
  expect(screen.getByText('Restore "Law" first')).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Restore Old' })).toBeNull();
});

it('is not for roles that may not restore', async () => {
  await show('contributor');
  expect(router.state.location.pathname).toBe('/pages');
  expect(api).not.toHaveBeenCalled();
});

// editor/src/pages/__tests__/TaxonomySection.test.jsx
// A term's form only offers a link where the site shows one.

import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import taxonomies from '../../../../taxonomies.json';
import TaxonomySection from '@/pages/TaxonomySection';

const TERM = {
  id: 't1',
  name: 'One',
  parent_id: null,
  page_id: null,
  description: '',
  url: '',
  location: '',
  email: '',
  phone: '',
  uses: 0,
};
const pageMap = {
  law: { id: 'law', entry_type: 'page', parent_id: null, path: '/law', fields: { title: 'Law' }, children: [] },
};

const api = vi.fn(async (url, { method } = {}) => {
  if (method === 'PUT') return { data: TERM };
  const name = url.split('/').at(-1);
  return { data: [TERM], taxonomy: { name, ...taxonomies[name], canAdd: true, canChange: true } };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

async function openTerm(taxonomy) {
  const router = createMemoryRouter(
    [
      {
        element: <Outlet context={{ pageMap }} />,
        children: [{ path: '/taxonomies/:name', element: <TaxonomySection /> }],
      },
    ],
    { initialEntries: [`/taxonomies/${taxonomy}`] },
  );
  await act(async () => {
    render(<RouterProvider router={router} />);
  });
  fireEvent.click(await screen.findByRole('button', { name: /^One/ }));
}
const saved = () => api.mock.calls.findLast(([, options]) => options?.method === 'PUT')[1].body;

describe('the form of a term', () => {
  it.each(['policy-areas', 'policy-categories', 'groups', 'tags'])('has no link for %s', async (name) => {
    await openTerm(name);
    expect(screen.getByLabelText('Description')).toBeDefined();
    expect(screen.queryByText(/^Links to/)).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(saved()).not.toHaveProperty('pageId');
  });

  it('links a department to a page here, or to another address', async () => {
    await openTerm('departments');
    expect(screen.getByLabelText('Or to another address')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /^Links to a page here/ }));
    fireEvent.click(screen.getByRole('treeitem', { name: 'Law' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(saved().pageId).toBe('law');
  });
});

import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthContext } from '@/contexts/AuthContext';
import MediaSection from '@/pages/MediaSection';

const TOTAL = 50;
let library;
let usage;
const api = vi.fn(async (url, { method = 'GET' } = {}) => {
  const { pathname, searchParams } = new URL(url, 'http://x');
  const id = pathname.split('/')[3];
  if (method === 'DELETE') {
    library = library.filter((m) => m.id !== id);
    return null;
  }
  if (id) return { data: { ...library.find((m) => m.id === id), usage } };
  const found = library.filter((m) => m.filename.includes(searchParams.get('search')));
  const from = Number(searchParams.get('offset'));
  return { data: found.slice(from, from + Number(searchParams.get('limit'))), total: found.length };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

beforeEach(() => {
  usage = [];
  library = Array.from({ length: TOTAL }, (_, i) => ({
    id: `med_${i}`,
    filename: `photo-${i}.jpg`,
    alt: '',
    size: 10,
  }));
});

const show = (role = 'editor') =>
  render(
    <AuthContext.Provider value={{ user: { role } }}>
      <MemoryRouter>
        <MediaSection />
      </MemoryRouter>
    </AuthContext.Provider>,
  );

const tiles = () => screen.queryAllByRole('button', { name: /photo-/ });

describe('MediaSection', () => {
  it('loads the rest on request, and searches', async () => {
    show();
    await waitFor(() => expect(tiles()).toHaveLength(48));
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(tiles()).toHaveLength(TOTAL));
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();

    fireEvent.change(screen.getByLabelText('Search images'), { target: { value: 'photo-49' } });
    await waitFor(() => expect(tiles()).toHaveLength(1));
  });

  it('asks before deleting an image', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: /photo-0/ }));
    await screen.findByText('Not used anywhere.');
    fireEvent.click(screen.getByRole('button', { name: 'Delete image' }));
    expect(library).toHaveLength(TOTAL);
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('button', { name: /photo-0/ })).toBeNull());
  });

  it("links to the pages using an image, which can't be deleted then", async () => {
    usage = [{ id: 'ent_1', entry_type: 'page', title: 'About' }];
    show();
    fireEvent.click(await screen.findByRole('button', { name: /photo-1\.jpg/ }));
    const link = await screen.findByRole('link', { name: 'About' });
    expect(link.getAttribute('href')).toBe('/pages/ent_1');
    expect(screen.getByRole('button', { name: 'Delete image' }).disabled).toBe(true);
  });

  it('offers contributors no delete, and viewers no changes at all', async () => {
    const { unmount } = show('contributor');
    fireEvent.click(await screen.findByRole('button', { name: /photo-0/ }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete image' })).toBeNull();
    unmount();

    show('viewer');
    fireEvent.click(await screen.findByRole('button', { name: /photo-0/ }));
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upload images' })).toBeNull();
  });
});

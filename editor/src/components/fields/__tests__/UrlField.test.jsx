// editor/src/components/fields/__tests__/UrlField.test.jsx

import { useState } from 'react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FieldRenderer } from '@/components/fields/FieldRenderer';

const PAGES = [
  { id: 'pg_research', label: 'Research', url: '/research' },
  { id: 'pg_labs', label: 'Research Labs', url: '/research/labs' },
];
const api = vi.fn();
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

beforeEach(() => {
  api.mockReset();
  api.mockImplementation(async (url) => {
    const target = new URL(url, 'http://x').searchParams.get('url');
    if (target) return { data: PAGES.find((page) => page.url === target) ?? null };
    return { data: PAGES };
  });
});

let value;
function TestField({ initial }) {
  const [current, setCurrent] = useState(initial);
  return (
    <FieldRenderer
      name="url"
      schema={{ type: 'url', label: 'URL' }}
      value={current}
      onChange={(next) => {
        value = next;
        setCurrent(next);
      }}
    />
  );
}

function show(initial) {
  value = initial;
  render(<TestField initial={initial} />);
  return screen.getByLabelText('URL');
}

const type = (input, text) => fireEvent.change(input, { target: { value: text } });

describe('UrlField', () => {
  it('finds a page by name, and says which one was chosen', async () => {
    const input = show('');
    type(input, 'rese');
    await screen.findByText('Research Labs');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(value).toBe('/research/labs');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(await screen.findByText('Leads to Research Labs')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Open in a new tab' }).getAttribute('href')).toBe(
      '/preview/page/pg_labs',
    );
  });

  it('suggests pages in the empty field, but Enter picks none by itself', async () => {
    const input = show(undefined);
    fireEvent.click(input);
    expect(await screen.findByText('Research')).toBeDefined();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(value).toBeUndefined();
  });

  it('warns about a page that is not there', async () => {
    show('/gone');
    expect(await screen.findByText('No page at this address')).toBeDefined();
  });

  it('completes an address, and leaves other sites unasked', () => {
    const input = show('');
    type(input, 'scu.edu/map');
    fireEvent.blur(input);
    expect(value).toBe('https://scu.edu/map');
    expect(api).not.toHaveBeenCalled();
  });

  it('keeps words that were not chosen from, and says they lead nowhere', () => {
    const input = show('');
    type(input, 'research');
    fireEvent.blur(input);
    expect(value).toBe('research');
    expect(screen.getByText(/^This isn't an address/)).toBeDefined();
  });

  it('closes the list with Escape', async () => {
    const input = show('');
    type(input, 'rese');
    await screen.findByText('Research');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

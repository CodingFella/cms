// editor/src/pages/__tests__/DocsSection.test.jsx

import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DocsSection from '@/pages/DocsSection';
import { parseDoc } from '@/utils/docs';

function open(url) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/docs" element={<DocsSection />} />
        <Route path="/docs/:slug" element={<DocsSection />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DocsSection', () => {
  it('lists the notes and opens one', () => {
    open('/docs');
    fireEvent.click(screen.getByRole('link', { name: 'Content types' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Content types');
    expect(screen.getByRole('heading', { name: 'Putting it on the live site' })).toBeTruthy();
  });

  it('shows the list for a note that does not exist', () => {
    open('/docs/gone');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Docs');
  });
});

it('names a note without a title after its file', () => {
  expect(parseDoc('../docs/tips.md', 'Hello')).toEqual({ slug: 'tips', title: 'tips', body: 'Hello' });
});

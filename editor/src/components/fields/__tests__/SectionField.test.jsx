// editor/src/components/fields/__tests__/SectionField.test.jsx
// Choosing a section from the page tree, with the mouse, by search and by keyboard.

import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { SectionField } from '@/components/fields/SectionField';

const pageMap = {};
const add = (id, parent, title, type = 'page') => {
  const fields = type === 'link' ? { label: title } : { title };
  pageMap[id] = { id, entry_type: type, parent_id: parent, path: `/${id}`, fields, children: [] };
  pageMap[parent]?.children.push(pageMap[id]);
};
add('ath', null, 'Athletics');
add('ath-news', 'ath', 'News');
add('eng', null, 'Engineering');
add('eng-cs', 'eng', 'Computer Science');
add('cs-news', 'eng-cs', 'News');
add('eng-news', 'eng', 'News');
add('eng-link', 'eng', 'News archive', 'link');

const onChange = vi.fn();
function Example({ start = '', required = true, map = pageMap }) {
  const [value, setValue] = useState(start);
  return (
    <SectionField
      name="parent"
      schema={{ label: 'Section', required, description: 'Where it goes' }}
      value={value}
      pageMap={map}
      slug="hello"
      onChange={(id) => {
        onChange(id);
        setValue(id);
      }}
    />
  );
}
const field = () => screen.getByRole('button', { name: /^Section/ });
const box = () => screen.getByRole('combobox', { name: /Section/ });
const names = () => screen.queryAllByRole('treeitem').map((el) => el.textContent);
const active = () => document.getElementById(box().getAttribute('aria-activedescendant'));
const press = (...keys) => keys.forEach((key) => fireEvent.keyDown(box(), { key }));

beforeEach(() => onChange.mockClear());

describe('SectionField', () => {
  it('shows the whole path and the URL of the chosen section', () => {
    render(<Example start="cs-news" />);
    expect(field().textContent).toBe('Engineering › Computer Science › News');
    expect(screen.getByText(/^URL:/).textContent).toBe('URL: /cs-news/hello');
  });

  it('opens at the chosen section, without links', () => {
    render(<Example start="eng-news" />);
    fireEvent.click(field());
    expect(names()).toEqual(['Athletics', 'Engineering', 'Computer Science', 'NewsCurrent']);
    expect(active().textContent).toBe('NewsCurrent');
    expect(document.activeElement).toBe(box());
  });

  it('replaces the section with one click', () => {
    render(<Example start="eng-news" />);
    fireEvent.click(field());
    fireEvent.click(screen.getByRole('treeitem', { name: 'Athletics' }));
    expect(onChange.mock.calls).toEqual([['ath']]);
    expect(field().textContent).toBe('Athletics');
    expect(document.activeElement).toBe(field());
  });

  it('searches the path, and shows where each match is', () => {
    render(<Example />);
    fireEvent.click(field());
    fireEvent.change(box(), { target: { value: 'eng news' } });
    expect(names()).toEqual(['Engineering', 'Computer Science', 'News', 'News']);
    // The keys only stop at matches.
    expect(active().getAttribute('aria-level')).toBe('3');
    press('ArrowDown');
    expect(active().getAttribute('aria-level')).toBe('2');
    press('Enter');
    expect(onChange.mock.calls).toEqual([['eng-news']]);
  });

  it('starts at the closest name', () => {
    const map = structuredClone(pageMap);
    map['eng-cs'].fields.title = 'News Archive';
    render(<Example map={map} />);
    fireEvent.click(field());
    fireEvent.change(box(), { target: { value: 'eng new' } });
    expect(names()).toEqual(['Engineering', 'News Archive', 'News', 'News']);
    expect(active().textContent).toBe('News');
  });

  it('says when nothing is found, also for signs with a meaning in patterns', () => {
    render(<Example />);
    fireEvent.click(field());
    fireEvent.change(box(), { target: { value: 'news (' } });
    expect(screen.getByRole('status').textContent).toBe('Nothing found');
    press('ArrowDown', 'Enter');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('goes through the tree by keyboard', () => {
    render(<Example />);
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(names()).toEqual(['Athletics', 'Engineering']);
    press('ArrowDown', 'ArrowRight');
    expect(active().getAttribute('aria-expanded')).toBe('true');
    press('ArrowRight');
    expect(active().textContent).toBe('Computer Science');
    press('ArrowLeft'); // to the page above
    expect(active().textContent).toBe('Engineering');
    press('ArrowLeft');
    expect(names()).toEqual(['Athletics', 'Engineering']);
  });

  it('closes with Escape, which stays inside the field', () => {
    const outside = vi.fn();
    render(
      <div onKeyDown={outside}>
        <Example start="ath" />
      </div>,
    );
    fireEvent.click(field());
    press('Escape');
    expect(outside).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field());
  });

  it('can only be cleared if it is optional', () => {
    const { unmount } = render(<Example start="ath" />);
    expect(screen.queryByRole('button', { name: 'Clear Section' })).toBeNull();
    unmount();
    render(<Example start="ath" required={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear Section' }));
    expect(field().textContent).toBe('Choose a section');
  });

  it('is what a block uses to choose a page', () => {
    const schema = { type: 'reference', to: 'page', label: 'Only from this section' };
    const element = (
      <FieldRenderer name="section" schema={schema} value="cs-news" onChange={onChange} />
    );
    const router = createMemoryRouter([
      { element: <Outlet context={{ pageMap }} />, children: [{ path: '/', element }] },
    ]);
    render(<RouterProvider router={router} />);
    const button = screen.getByRole('button', { name: /^Only from this section/ });
    expect(button.textContent).toBe('Engineering › Computer Science › News');
    fireEvent.click(screen.getByRole('button', { name: 'Clear Only from this section' }));
    expect(onChange.mock.calls).toEqual([['']]);
  });

  it('does not call a section deleted before the tree has loaded', () => {
    render(<Example start="ath" map={{}} />);
    expect(field().textContent).toBe('...');
  });
});

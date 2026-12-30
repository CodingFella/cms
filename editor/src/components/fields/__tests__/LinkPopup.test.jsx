// editor/src/components/fields/__tests__/LinkPopup.test.jsx
//
// Seeing where a link leads, and making and changing links. Positions need a
// real browser.

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EditorContent } from '@tiptap/react';
import { Editor } from '@tiptap/core';
import { buildExtensions } from '@/components/fields/richTextExtensions';
import LinkPopup from '@/components/fields/LinkPopup';

const api = vi.fn();
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const RESEARCH = { id: 'pg_research', label: 'Research', url: '/research' };

beforeEach(() => {
  api.mockReset();
  api.mockImplementation(async (url) => {
    if (url === '/editor/links/target?url=%2Fresearch%23labs') return { data: RESEARCH };
    if (url.startsWith('/editor/links/target')) return { data: null };
    return { data: url.includes('nothing') ? [] : [RESEARCH] };
  });
});

// jsdom has no layout to find a position in
document.elementFromPoint = () => null;

let editor;
afterEach(() => editor.destroy());

function show(content, editable = true) {
  editor = new Editor({ extensions: buildExtensions(undefined, () => ({})), content, editable });
  render(
    <>
      <EditorContent editor={editor} />
      <LinkPopup editor={editor} />
    </>,
  );
}

// Ctrl, because jsdom isn't a Mac
const pressCmdK = () => fireEvent.keyDown(editor.view.dom, { key: 'k', ctrlKey: true });

function openForm(from, to = from) {
  act(() => void editor.commands.setTextSelection({ from, to }));
  pressCmdK();
  return screen.getByRole('combobox');
}

describe('clicking a link', () => {
  it('shows which page it leads to, and opens that', async () => {
    show('<p>See <a href="/research#labs">our labs</a>.</p>');
    fireEvent.click(screen.getByText('our labs'));

    expect(await screen.findByText('Research')).toBeDefined();
    expect(screen.getByText('/research#labs')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Open in a new tab' }).getAttribute('href')).toBe(
      '/preview/page/pg_research#labs',
    );
  });

  it('says when no page is there', async () => {
    show('<p><a href="/gone">Old</a></p>');
    fireEvent.click(screen.getByText('Old'));

    expect(await screen.findByText('No page at this address')).toBeDefined();
    expect(screen.queryByTitle('Open in a new tab')).toBeNull();
  });

  it("doesn't call a link broken when it couldn't look", async () => {
    api.mockRejectedValue(new Error('Offline'));
    show('<p><a href="/research">Labs</a></p>');
    fireEvent.click(screen.getByText('Labs'));

    expect(await screen.findByText("Couldn't look up this page")).toBeDefined();
  });

  it('names other sites without asking the server', () => {
    show('<p><a href="https://www.scu.edu/map/">Map</a></p>');
    fireEvent.click(screen.getByText('Map'));

    expect(screen.getByText('scu.edu')).toBeDefined();
    expect(api).not.toHaveBeenCalled();
  });

  it('only shows it to those who cannot edit', () => {
    show('<p><a href="https://www.scu.edu/map/">Map</a></p>', false);
    fireEvent.click(screen.getByText('Map'));

    expect(screen.getByTitle('Open in a new tab')).toBeDefined();
    expect(screen.queryByTitle('Edit link')).toBeNull();
    expect(screen.queryByTitle('Remove link')).toBeNull();
  });

  it('removes the whole link, and closes with Escape or by typing', () => {
    show('<p>See <a href="https://a.edu">a <strong>bold</strong> map</a>.</p>');
    fireEvent.click(screen.getByText('bold'));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByText('bold'));
    act(() => void editor.commands.insertContent('x'));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByText('bold', { exact: false, selector: 'strong' }));
    fireEvent.click(screen.getByTitle('Remove link'));
    expect(editor.getHTML()).not.toContain('<a');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('selecting the text of a link', () => {
  const LINK = '<p>See <a href="https://a.edu">the map</a>.</p>';

  // Regression: the browser still has the old selection when the click arrives.
  it('shows the card after a click on text that was selected', () => {
    show(LINK);
    act(() => void editor.chain().focus().selectAll().run());
    fireEvent.click(screen.getByText('the map'));
    expect(screen.getByRole('dialog')).toBeDefined();
    expect(editor.state.selection.empty).toBe(true);
  });

  it('shows nothing after dragging', () => {
    show(LINK);
    fireEvent.mouseDown(screen.getByText('the map'), { clientX: 10 });
    fireEvent.click(screen.getByText('the map'), { clientX: 60 });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('making a link', () => {
  it('finds a page, and leaves what is typed next out of the link', async () => {
    show('<p>See our labs</p>');
    const input = openForm(9, 13);
    fireEvent.change(input, { target: { value: 'rese' } });
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/editor/links?search=rese'),
    );
    await screen.findByText('Research');
    fireEvent.keyDown(input, { key: 'Enter' });
    act(() => void editor.view.dispatch(editor.state.tr.insertText('!')));

    expect(editor.getHTML()).toBe('<p>See our <a href="/research">labs</a>!</p>');
  });

  it('takes a pasted address, and adds https:// to it', () => {
    show('<p>Map</p>');
    const input = openForm(1, 4);
    fireEvent.change(input, { target: { value: 'scu.edu/map' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(editor.getHTML()).toBe('<p><a href="https://scu.edu/map">Map</a></p>');
  });

  it('picks nothing by itself with Enter in the empty box', async () => {
    show('<p>Map</p>');
    const input = openForm(1, 4);
    await screen.findByText('Research');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(editor.getHTML()).toBe('<p>Map</p>');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(editor.getHTML()).toBe('<p><a href="/research">Map</a></p>');
  });

  it('says when nothing was found', async () => {
    show('<p>Map</p>');
    fireEvent.change(openForm(1, 4), { target: { value: 'nothing' } });
    expect(await screen.findByText(/^No pages found/)).toBeDefined();
  });

  it('changes the link at the cursor as a whole', () => {
    show('<p>See <a href="https://a.edu">the map</a>.</p>');
    const input = openForm(8);
    expect(input.value).toBe('https://a.edu');
    fireEvent.change(input, { target: { value: 'https://b.edu' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(editor.getHTML()).toBe('<p>See <a href="https://b.edu">the map</a>.</p>');
  });

  it('needs selected text or a link', () => {
    show('<p>Map</p>');
    pressCmdK();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

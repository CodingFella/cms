// editor/src/components/fields/__tests__/RichTextField.test.jsx
//
// The Tiptap-based richText control. Real editing gestures (typing, selecting)
// need a browser, but mounting, toolbar gating by allowedTags, command
// round-trips through onChange, and external value re-sync all run in jsdom.

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { RichTextField } from '@/components/fields/RichTextField';
import {
  MarkerBulletList,
  defaultBulletMarker,
} from '@/components/fields/richTextLists';
import {
  buildSlashItems,
  filterSlashItems,
  slashExtension,
} from '@/components/fields/richTextSlash';

// Mirrors content-types/rich-text-section body.
const FULL_SCHEMA = {
  type: 'richText',
  label: 'Body',
  allowedTags: ['p', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote'],
};

// Mirrors content-types/accordion items.*.body: no headings, no blockquote.
const LIMITED_SCHEMA = {
  type: 'richText',
  label: 'Body',
  allowedTags: ['p', 'strong', 'em', 'a', 'ul', 'ol', 'li'],
};

function renderField(props) {
  return render(
    <RichTextField name="body" schema={FULL_SCHEMA} onChange={() => {}} {...props} />,
  );
}

describe('RichTextField', () => {
  it('renders the HTML value as rich content', () => {
    renderField({ value: '<p>This site is <strong>powered</strong> by a CMS.</p>' });

    const strong = screen.getByText('powered');
    expect(strong.tagName).toBe('STRONG');
  });

  it('shows a toolbar button for each allowed tag', () => {
    renderField({ value: '' });

    // Bold/Italic/Link also exist in the selection bubble menu, hence getAll.
    for (const title of [
      'Bold',
      'Italic',
      'Heading 2',
      'Heading 3',
      'Bullet list',
      'Numbered list',
      'Blockquote',
      'Link',
    ]) {
      expect(screen.getAllByTitle(title).length).toBeGreaterThan(0);
    }
  });

  it('hides toolbar buttons whose tags the sanitizer would strip', () => {
    renderField({ schema: LIMITED_SCHEMA, value: '' });

    expect(screen.queryByTitle('Heading 2')).toBeNull();
    expect(screen.queryByTitle('Heading 3')).toBeNull();
    expect(screen.queryByTitle('Blockquote')).toBeNull();
    expect(screen.getAllByTitle('Bold').length).toBeGreaterThan(0);
    expect(screen.getByTitle('Bullet list')).toBeDefined();
  });

  it('marks the empty field with a placeholder hint', () => {
    const { container } = renderField({ value: '' });

    const first = container.querySelector('.richtext-body > p:first-child');
    expect(first.classList.contains('is-editor-empty')).toBe(true);
    expect(first.getAttribute('data-placeholder')).toBe("Type '/' for commands…");
  });

  it('reports command results through onChange as an HTML string', () => {
    const onChange = vi.fn();
    renderField({ value: '<p>Hello</p>', onChange });

    // The cursor sits at the start of the doc; toggling H2 rewrites the block.
    fireEvent.click(screen.getByTitle('Heading 2'));

    expect(onChange).toHaveBeenCalledWith('<h2>Hello</h2>');
  });

  it('shows list style pickers only while the cursor is inside a list', () => {
    // Content is a single list, so the initial cursor sits inside it.
    const { unmount } = renderField({ value: '<ol><li><p>one</p></li></ol>' });
    expect(screen.getByTitle('Roman numbering')).toBeDefined();
    expect(screen.queryByTitle('Disc bullets')).toBeNull();
    unmount();

    renderField({ value: '<p>no list here</p>' });
    expect(screen.queryByTitle('Roman numbering')).toBeNull();
    expect(screen.queryByTitle('Disc bullets')).toBeNull();
  });

  it('restyles an ordered list via the native type attribute', () => {
    const onChange = vi.fn();
    renderField({ value: '<ol><li><p>one</p></li></ol>', onChange });

    fireEvent.click(screen.getByTitle('Roman numbering'));

    expect(onChange).toHaveBeenCalledWith('<ol type="i"><li><p>one</p></li></ol>');
  });

  it('restyles a bullet list via an allowlisted marker class', () => {
    const onChange = vi.fn();
    renderField({ value: '<ul><li><p>one</p></li></ul>', onChange });

    fireEvent.click(screen.getByTitle('Square bullets'));

    expect(onChange).toHaveBeenCalledWith(
      '<ul class="list-square"><li><p>one</p></li></ul>',
    );
  });

  it('parses saved list styles back and marks the active picker button', () => {
    renderField({ value: '<ul class="list-circle"><li><p>one</p></li></ul>' });

    expect(screen.getByTitle('Circle bullets').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTitle('Disc bullets').getAttribute('aria-pressed')).toBe('false');
  });

  it('highlights the depth default and stores nothing when re-picking it', () => {
    const onChange = vi.fn();
    // Top level: the depth default is disc, so it reads as active without any
    // stored marker, and clicking it must not dirty the entry.
    renderField({ value: '<ul><li><p>one</p></li></ul>', onChange });

    expect(screen.getByTitle('Disc bullets').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTitle('Disc bullets'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('re-syncs when the value prop changes externally (e.g. save reset)', () => {
    const { rerender } = renderField({ value: '<p>Draft</p>' });
    expect(screen.getByText('Draft')).toBeDefined();

    rerender(
      <RichTextField
        name="body"
        schema={FULL_SCHEMA}
        value="<p>Server copy</p>"
        onChange={() => {}}
      />,
    );

    expect(screen.getByText('Server copy')).toBeDefined();
    expect(screen.queryByText('Draft')).toBeNull();
  });
});

describe('defaultBulletMarker', () => {
  // A headless editor so the cursor can be placed at each nesting level.
  function editorWith(content) {
    return new Editor({
      extensions: [StarterKit.configure({ bulletList: false }), MarkerBulletList],
      content,
    });
  }

  function selectionAtText(editor, text) {
    let at = null;
    editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === text) at = pos;
    });
    if (at === null) throw new Error(`text not found: ${text}`);
    editor.commands.setTextSelection(at);
    return editor.state.selection;
  }

  it('cycles disc, circle, square, then wraps by nesting depth', () => {
    const editor = editorWith(
      '<ul><li><p>a</p>' +
        '<ul><li><p>b</p>' +
        '<ul><li><p>c</p>' +
        '<ul><li><p>d</p></li></ul>' +
        '</li></ul>' +
        '</li></ul>' +
        '</li></ul>',
    );

    expect(defaultBulletMarker(selectionAtText(editor, 'a'))).toBe('disc');
    expect(defaultBulletMarker(selectionAtText(editor, 'b'))).toBe('circle');
    expect(defaultBulletMarker(selectionAtText(editor, 'c'))).toBe('square');
    expect(defaultBulletMarker(selectionAtText(editor, 'd'))).toBe('disc');
    editor.destroy();
  });

  it('counts ordered list ancestors toward the cycle, like the UA sheet', () => {
    const editor = editorWith(
      '<ol><li><p>x</p><ul><li><p>y</p></li></ul></li></ol>',
    );

    expect(defaultBulletMarker(selectionAtText(editor, 'y'))).toBe('circle');
    expect(defaultBulletMarker(selectionAtText(editor, 'x'))).toBeNull();
    editor.destroy();
  });
});

describe('slash commands', () => {
  it('builds only the items the allowedTags permit', () => {
    const full = buildSlashItems(new Set(FULL_SCHEMA.allowedTags));
    expect(full.map((i) => i.key)).toEqual([
      'paragraph',
      'h2',
      'h3',
      'ul',
      'ol',
      'blockquote',
    ]);

    // Accordion bodies: no headings or blockquote, so nothing to convert
    // "Text" back from either - just the two lists.
    const limited = buildSlashItems(new Set(LIMITED_SCHEMA.allowedTags));
    expect(limited.map((i) => i.key)).toEqual(['ul', 'ol']);
  });

  it('filters by title and keywords, case-insensitively', () => {
    const items = buildSlashItems(new Set(FULL_SCHEMA.allowedTags));

    expect(filterSlashItems(items, 'HEAD').map((i) => i.key)).toEqual(['h2', 'h3']);
    expect(filterSlashItems(items, 'quote').map((i) => i.key)).toEqual(['blockquote']);
    expect(filterSlashItems(items, '').length).toBe(items.length);
    expect(filterSlashItems(items, 'zzz')).toEqual([]);
  });

  it('activates on "/", filters as you type, and runs the picked command', async () => {
    const calls = { start: null, exit: false };
    const render = () => ({
      onStart: (props) => {
        calls.start = props;
      },
      onUpdate: (props) => {
        calls.start = props;
      },
      onExit: () => {
        calls.exit = true;
      },
    });

    const items = buildSlashItems(new Set(FULL_SCHEMA.allowedTags));
    const editor = new Editor({
      // trailingNode off, matching buildExtensions in the component.
      extensions: [StarterKit.configure({ trailingNode: false }), slashExtension(items, render)],
      content: '<p></p>',
    });

    editor.commands.insertContent('/head');
    // The plugin resolves items asynchronously: onStart fires with [] and an
    // update follows with the resolved list one microtask later.
    await new Promise((r) => setTimeout(r, 0));
    expect(calls.start).not.toBeNull();
    expect(calls.start.items.map((i) => i.key)).toEqual(['h2', 'h3']);

    // Picking "Heading 2" deletes the typed "/head" and converts the block.
    calls.start.command(calls.start.items[0]);
    expect(editor.getHTML()).toBe('<h2></h2>');
    expect(calls.exit).toBe(true);
    editor.destroy();
  });
});

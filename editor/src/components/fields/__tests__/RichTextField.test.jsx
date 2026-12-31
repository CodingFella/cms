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
import { buildExtensions } from '@/components/fields/richTextExtensions';
import {
  ListColumnsAttribute,
  MarkerBulletList,
  defaultBulletMarker,
  setListAttributes,
} from '@/components/fields/richTextLists';
import {
  buildSlashItems,
  filterSlashItems,
  slashExtension,
} from '@/components/fields/richTextSlash';
import { currentTextStyle } from '@/components/fields/richTextStyles';

// Mirrors content-types/rich-text-section body.
const FULL_SCHEMA = {
  type: 'richText',
  label: 'Body',
  allowedTags: ['p', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote'],
  textStyles: ['lead'],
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

// The selection bubble has a style menu too, after the toolbar's.
const styleButton = () => screen.getAllByTitle('Text style')[0];

function pickStyle(name) {
  fireEvent.click(styleButton());
  fireEvent.click(screen.getByRole('menuitemradio', { name }));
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
      'Text style',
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

    expect(screen.queryByTitle('Text style')).toBeNull();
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

    // The cursor sits at the start of the doc; picking H2 rewrites the block.
    pickStyle('Heading 2');

    expect(onChange).toHaveBeenCalledWith('<h2>Hello</h2>');
  });

  it('switches a paragraph to lead and back', () => {
    const onChange = vi.fn();
    renderField({ value: '<p>Hello</p>', onChange });

    pickStyle('Lead');
    expect(onChange).toHaveBeenLastCalledWith('<p class="lead">Hello</p>');
    expect(styleButton().textContent).toBe('Lead');
    pickStyle('Text');
    expect(onChange).toHaveBeenLastCalledWith('<p>Hello</p>');
  });

  it('drops the lead style where the schema does not offer it', () => {
    const { container } = renderField({
      schema: LIMITED_SCHEMA,
      value: '<p class="lead">Hello</p>',
    });
    expect(container.querySelector('p.lead')).toBeNull();
  });

  it('opens the style menu by keyboard, on the current style', () => {
    renderField({ value: '<h2>Hello</h2>' });
    fireEvent.click(styleButton(), { detail: 0 });

    const current = screen.getByRole('menuitemradio', { name: 'Heading 2' });
    expect(current.ariaChecked ?? current.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(current);
    fireEvent.keyDown(current, { key: 'ArrowUp' });
    expect(document.activeElement.textContent).toBe('Lead');
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(styleButton());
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

describe('MarkerBulletList', () => {
  it('keeps a list without bullets', () => {
    const editor = new Editor({
      extensions: [StarterKit.configure({ bulletList: false, trailingNode: false }), MarkerBulletList],
      content: '<ul class="list-none" role="list"><li><p>a</p></li></ul>',
    });
    expect(editor.getHTML()).toBe('<ul class="list-none"><li><p>a</p></li></ul>');
    editor.destroy();
  });
});

describe('setListAttributes', () => {
  // Regression: the toolbar's bullet styles did nothing after opening a list's menu.
  it('restyles a list that is selected as a whole, and keeps it selected', () => {
    const editor = new Editor({
      extensions: [StarterKit.configure({ bulletList: false, trailingNode: false }), MarkerBulletList],
      content: '<ul><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>',
    });
    editor.commands.setNodeSelection(0);
    expect(defaultBulletMarker(editor.state.selection)).toBe('disc');
    setListAttributes(editor, 'bulletList', { marker: 'none' });
    expect(editor.getHTML()).toBe('<ul class="list-none"><li><p>a</p><ul><li><p>b</p></li></ul></li></ul>');
    expect(editor.state.selection.node?.type.name).toBe('bulletList');
    editor.destroy();
  });
});

describe('setListColumns', () => {
  it('sets, keeps and clears the columns of a list, and nothing else', () => {
    const editor = new Editor({
      extensions: [StarterKit.configure({ bulletList: false, trailingNode: false }), MarkerBulletList, ListColumnsAttribute],
      content: '<ul class="list-square list-columns-3"><li><p>a</p></li></ul><ol><li><p>b</p></li></ol><p>c</p>',
    });
    const html = editor.getHTML();
    expect(html).toContain('<ul class="list-columns-3 list-square">');

    editor.commands.setListColumns(0, 1);
    expect(editor.getHTML()).toContain('<ul class="list-square">');
    const numbered = editor.state.doc.child(0).nodeSize;
    editor.commands.setListColumns(numbered, 2);
    expect(editor.getHTML()).toContain('<ol class="list-columns-2">');
    const text = numbered + editor.state.doc.child(1).nodeSize;
    expect(editor.commands.setListColumns(text, 2)).toBe(false);
    editor.destroy();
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

describe('lead paragraphs', () => {
  function editorWith(content) {
    return new Editor({
      extensions: buildExtensions(FULL_SCHEMA.allowedTags, () => ({}), { textStyles: ['lead'] }),
      content,
    });
  }

  it('goes back to plain text after Enter', () => {
    const editor = editorWith('<p class="lead">Hello</p>');
    editor.chain().setTextSelection(6).splitBlock().insertContent('Next').run();
    expect(editor.getHTML()).toBe('<p class="lead">Hello</p><p>Next</p>');
    editor.destroy();
  });

  it('is a style of a whole list, and of text selected with it', () => {
    const items = '<li><p>One</p><ul><li><p>In</p></li></ul></li><li><p>Two</p></li>';
    const editor = editorWith(`<h2>Head</h2><ul>${items}</ul><p>After</p>`);
    editor.commands.setTextSelection(16); // in the inner list
    editor.commands.setLead();
    const lead = `<h2>Head</h2><ul class="lead">${items}</ul><p>After</p>`;
    expect(editor.getHTML()).toBe(lead);
    expect(currentTextStyle(editor.state.selection)).toBe('lead');
    editor.commands.setLead(); // again: nothing changes
    expect(editor.getHTML()).toBe(lead);
    editor.commands.setParagraph();
    expect(editor.getHTML()).toBe(`<h2>Head</h2><ul>${items}</ul><p>After</p>`);

    editor.commands.setNodeSelection(6); // the list, as its dots select it
    editor.commands.setLead();
    expect(editor.getHTML()).toBe(lead);
    expect(currentTextStyle(editor.state.selection)).toBe('lead');

    editor.commands.selectAll();
    editor.commands.setParagraph();
    expect(editor.getHTML()).toBe(`<p>Head</p><ul>${items}</ul><p>After</p>`);
    editor.commands.selectAll();
    editor.commands.setLead();
    expect(editor.getHTML()).toBe(
      `<p class="lead">Head</p><ul class="lead">${items}</ul><p class="lead">After</p>`,
    );
    editor.destroy();
  });

  it('loses the style inside a list or quote', () => {
    const editor = editorWith('<p class="lead">Hello</p>');
    editor.commands.toggleBulletList();
    expect(editor.getHTML()).toBe('<ul><li><p>Hello</p></li></ul>');
    editor.commands.toggleBulletList();
    editor.commands.setLead();
    editor.commands.toggleBlockquote();
    expect(editor.getHTML()).toBe('<blockquote><p>Hello</p></blockquote>');
    editor.destroy();
  });

  it('turns an empty lead into plain text on Backspace', () => {
    const editor = editorWith('<p>One</p><p class="lead"></p>');
    editor.commands.setTextSelection(6);
    editor.commands.keyboardShortcut('Backspace');
    expect(editor.getHTML()).toBe('<p>One</p><p></p>');
    editor.destroy();
  });
});

describe('text of policies', () => {
  const allowedTags = [...FULL_SCHEMA.allowedTags, 'h4', 'h5', 'br'];

  it('keeps small headings, line breaks and the numbering of lists', () => {
    const content =
      '<h4>A</h4><h5>B</h5><p>One<br>two</p>' +
      '<ol start="3" type="A"><li><p>x</p><ol type="I"><li><p>y</p></li></ol></li></ol>';
    const editor = new Editor({ extensions: buildExtensions(allowedTags, () => ({})), content });
    expect(editor.getHTML()).toBe(content);
    editor.destroy();
  });

  it('offers small headings only where they are allowed', () => {
    const { unmount } = renderField({ value: '<p>x</p>', schema: { ...FULL_SCHEMA, allowedTags } });
    pickStyle('Heading 4');
    expect(document.querySelector('.ProseMirror h4').textContent).toBe('x');
    unmount();
    renderField({ value: '<p>x</p>' });
    fireEvent.click(styleButton());
    expect(screen.queryByRole('menuitemradio', { name: 'Heading 4' })).toBeNull();
  });
});

describe('changing the kind of a list', () => {
  const items = '<li><p>One</p></li><li><p>Two</p></li>';
  const bullets = `<p>x</p><ul class="lead list-columns-2 list-none">${items}</ul>`;
  const numbers = `<p>x</p><ol class="lead list-columns-2">${items}</ol>`;

  // Regression: the columns went away, and of a list selected by its dots only the
  // first item changed while the rest fell out of the list.
  it.each([
    ['the cursor in it', (commands) => commands.setTextSelection(7)],
    ['all of it selected', (commands) => commands.setNodeSelection(3)],
  ])('keeps its columns and style, with %s', (_, select) => {
    const editor = new Editor({
      extensions: buildExtensions(FULL_SCHEMA.allowedTags, () => ({}), { textStyles: ['lead'] }),
      content: bullets,
    });
    select(editor.commands);
    const { empty } = editor.state.selection;
    editor.commands.toggleOrderedList();
    expect(editor.getHTML()).toBe(numbers);
    expect(editor.state.selection.empty).toBe(empty);
    editor.commands.toggleBulletList();
    expect(editor.getHTML()).toBe(bullets.replace(' list-none', ''));
    editor.destroy();
  });

  it('takes all items out of a list that is selected as a whole', () => {
    const editor = new Editor({
      extensions: buildExtensions(FULL_SCHEMA.allowedTags, () => ({}), { textStyles: ['lead'] }),
      content: bullets,
    });
    editor.commands.setNodeSelection(3);
    editor.commands.toggleBulletList();
    expect(editor.getHTML()).toBe('<p>x</p><p>One</p><p>Two</p>');
    editor.destroy();
  });
});

describe('slash commands', () => {
  it('builds only the items the allowedTags permit', () => {
    const full = buildSlashItems(new Set(FULL_SCHEMA.allowedTags), FULL_SCHEMA.textStyles);
    expect(full.map((i) => i.key)).toEqual([
      'paragraph',
      'lead',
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

describe('Shift+Enter', () => {
  const pressIn = (allowedTags) => {
    const editor = new Editor({ extensions: buildExtensions(allowedTags, () => ({})), content: '<p>500 El Camino Real</p>' });
    editor.commands.setTextSelection(5);
    editor.view.dom.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true }),
    );
    return editor.getHTML();
  };

  it('starts a new line in the same paragraph where the field allows it', () => {
    expect(pressIn([...FULL_SCHEMA.allowedTags, 'br'])).toBe('<p>500 <br>El Camino Real</p>');
    expect(pressIn(LIMITED_SCHEMA.allowedTags)).not.toContain('<br>');
  });
});

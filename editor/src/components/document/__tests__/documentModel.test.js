// editor/src/components/document/__tests__/documentModel.test.js

import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import richText from '../../../../../content-types/rich-text-section/schema.json';
import { buildExtensions } from '@/components/fields/richTextExtensions';
import {
  assignSectionKeys,
  documentExtensions,
  insertEmbed,
  isPlainText,
  moveEmbed,
  moveTarget,
  readSections,
  removeEmbed,
  toDocument,
} from '@/components/document/documentModel';

const TEXT = { id: 'ct_text', name: 'rich-text-section', schema: richText };
const text = (id, body, fields) => ({
  id,
  span: 12,
  entry: { id, content_type_id: 'ct_text', fields: { body, maxWidth: 'narrow', ...fields } },
});
const card = (id) => ({ id, span: 12, entry: { id, content_type_id: 'ct_hero', fields: {} } });

let editor;
afterEach(() => editor?.destroy());

function open(blocks) {
  const known = new Set([...blocks.map((b) => b.id), 'new-hero']);
  const extensions = [
    ...buildExtensions(richText.fields.body.allowedTags, () => ({}), {
      textStyles: richText.fields.body.textStyles,
      starterKit: { document: false },
    }),
    ...documentExtensions({ nodeView: null, isKnown: (key) => known.has(key) }),
  ];
  editor = new Editor({ extensions, content: toDocument(blocks, TEXT, extensions) });
  return editor;
}
const sections = () =>
  readSections(editor.state.doc).map((s) => [s.key, s.kind === 'text' ? s.html : s.kind]);
const nodeTypes = () => editor.getJSON().content.map((n) => n.type);
const posOf = (needle) => {
  let found;
  editor.state.doc.descendants((n, pos) => {
    if (n.isText && n.text.includes(needle)) found = pos;
  });
  return found;
};

const posOfEmbed = (key) => {
  let found;
  editor.state.doc.forEach((n, pos) => {
    if (n.attrs.key === key) found = pos;
  });
  return found;
};

describe('page document', () => {
  it('keeps lead text through a round trip', () => {
    open([text('a', '<p class="lead">One</p>'), text('b', '<p>Two</p>')]);
    expect(sections()).toEqual([
      ['a', '<p class="lead">One</p>'],
      ['b', '<p>Two</p>'],
    ]);
  });

  it('round-trips a page, keeping adjacent text entries apart', () => {
    open([card('hero'), text('a', '<h2>One</h2><p>Two</p>'), text('b', '<ul><li><p>x</p></li></ul>'), card('cta')]);
    expect(sections()).toEqual([
      ['hero', 'embed'],
      ['a', '<h2>One</h2><p>Two</p>'],
      ['b', '<ul><li><p>x</p></li></ul>'],
      ['cta', 'embed'],
    ]);
  });

  it('keeps text with a non-default setting as a card', () => {
    expect(isPlainText(text('a', '<p>x</p>'), TEXT)).toBe(true);
    expect(isPlainText(text('a', '<p>x</p>', { maxWidth: 'wide' }), TEXT)).toBe(false);
    expect(isPlainText({ ...text('a', '<p>x</p>'), span: 6 }, TEXT)).toBe(false);
  });

  it('leaves room to type around embeds without storing it', () => {
    open([card('hero'), card('cta')]);
    expect(nodeTypes()).toEqual(['paragraph', 'embed', 'paragraph', 'embed', 'paragraph']);
    expect(sections()).toEqual([['hero', 'embed'], ['cta', 'embed']]);
  });

  it('splits text around an inserted block; the first part keeps its entry', () => {
    open([text('a', '<p>One</p><p>Two</p>')]);
    editor.commands.setTextSelection(posOf('One') + 3);
    insertEmbed(editor, { key: 'new-hero', type: 'hero' });
    const { from } = editor.state.selection;
    expect(from).toBeLessThan(posOf('Two') + 1); // cursor waits below the block
    expect(from).toBeGreaterThan(posOfEmbed('new-hero'));
    expect(sections()).toEqual([['a', '<p>One</p>'], ['new-hero', 'embed'], [null, '<p>Two</p>']]);

    assignSectionKeys(editor);
    const key = sections()[2][0];
    expect(key).toMatch(/^new-/);
    editor.commands.insertContentAt(posOf('Two') + 3, '!');
    expect(sections()[2]).toEqual([key, '<p>Two!</p>']);
  });

  it('keeps the entry when its text becomes a list, or gets text before it', () => {
    open([card('hero'), text('a', '<p>One</p>')]);
    editor.chain().setTextSelection(posOf('One')).toggleBulletList().run();
    expect(sections()[1]).toEqual(['a', '<ul><li><p>One</p></li></ul>']);
    editor.commands.insertContentAt(editor.state.doc.child(0).nodeSize + 1, '<p>Zero</p>');
    expect(sections()[1]).toEqual(['a', '<p>Zero</p><ul><li><p>One</p></li></ul>']);
  });

  it('drops copies of a block and blocks from another page', () => {
    open([card('hero')]);
    const end = () => editor.state.doc.content.size;
    editor.commands.insertContentAt(end(), '<div data-embed="hero"></div>');
    editor.commands.insertContentAt(end(), '<div data-embed="elsewhere"></div>');
    expect(sections()).toEqual([['hero', 'embed']]);
  });

  it('leaves no stray blank lines behind when a block is moved', () => {
    open([card('a'), card('b'), card('c')]);
    const before = nodeTypes();
    editor.commands.setNodeSelection(posOfEmbed('c'));
    editor.view.someProp('handleKeyDown', (f) =>
      f(editor.view, new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true })),
    );
    expect(sections().map(([key]) => key)).toEqual(['a', 'c', 'b']);
    expect(nodeTypes()).toEqual(before);
  });

  it('moves a block past one paragraph at a time', () => {
    open([card('hero'), text('a', '<p>One</p><p>Two</p>'), card('cta')]);
    const order = () => sections().map(([key, html]) => (html === 'embed' ? key : html));
    moveEmbed(editor, posOfEmbed('hero'), 1);
    expect(order()).toEqual(['<p>One</p>', 'hero', '<p>Two</p>', 'cta']);
    moveEmbed(editor, posOfEmbed('hero'), 1);
    expect(order()).toEqual(['<p>One</p><p>Two</p>', 'hero', 'cta']);
    moveEmbed(editor, posOfEmbed('hero'), -1);
    expect(order()).toEqual(['<p>One</p>', 'hero', '<p>Two</p>', 'cta']);
  });

  it('has nowhere to move a block that only blank lines separate from the edge', () => {
    open([card('hero'), text('a', '<p>One</p>'), card('cta')]);
    const { doc } = editor.state;
    expect(moveTarget(doc, posOfEmbed('hero'), -1)).toBeNull();
    expect(moveTarget(doc, posOfEmbed('cta'), 1)).toBeNull();
    moveEmbed(editor, posOfEmbed('hero'), -1);
    expect(editor.state.doc).toBe(doc);
  });

  it('undoes a removal without the edit just before it', () => {
    open([text('a', '<p>One</p>'), card('hero')]);
    editor.commands.insertContentAt(posOf('One') + 3, '!');
    removeEmbed(editor, posOfEmbed('hero'));
    editor.commands.undo();
    expect(sections()).toEqual([['a', '<p>One!</p>'], ['hero', 'embed']]);
  });

  it('brings a removed block back on undo', () => {
    open([card('hero')]);
    editor.commands.deleteRange({ from: 2, to: 3 });
    expect(sections()).toEqual([]);
    editor.commands.undo();
    expect(sections()).toEqual([['hero', 'embed']]);
  });
});

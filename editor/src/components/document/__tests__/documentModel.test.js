// editor/src/components/document/__tests__/documentModel.test.js

import { describe, it, expect, afterEach } from 'vitest';
import { Editor } from '@tiptap/core';
import richText from '../../../../../content-types/rich-text-section/schema.json';
import { buildExtensions } from '@/components/fields/richTextExtensions';
import { currentBackground } from '@/components/document/blockBackground';
import { canBeLineAt, fullWidthAction, linePosition, toggleFullWidth } from '@/components/document/fullWidthLine';
import { currentAlign } from '@/components/document/sectionAlign';
import {
  assignSectionKeys,
  canMoveNode,
  documentExtensions,
  insertEmbed,
  isPlainText,
  moveNode,
  moveTarget,
  readSections,
  removeNode,
  toDocument,
} from '@/components/document/documentModel';

const TEXT = { id: 'ct_text', name: 'rich-text-section', schema: richText };
const text = (id, body, fields) => ({
  id,
  span: 12,
  entry: { id, content_type_id: 'ct_text', fields: { body, ...fields } },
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
    ...documentExtensions({
      nodeView: null,
      isKnown: (key) => known.has(key),
      hasOwnBackground: (node) => node.attrs.key === 'cta',
      line: { isBanner: (node) => node.attrs.key === 'hero' },
    }),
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
    const tone = { type: 'enum', values: ['calm', 'loud'], default: 'calm' };
    const withSetting = { ...TEXT, schema: { ...richText, fields: { ...richText.fields, tone } } };
    expect(isPlainText(text('a', '<p>x</p>', { tone: 'calm' }), withSetting)).toBe(true);
    expect(isPlainText(text('a', '<p>x</p>', { tone: 'loud' }), withSetting)).toBe(false);
    expect(isPlainText({ ...text('a', '<p>x</p>'), span: 6 }, TEXT)).toBe(false);
  });

  describe('alignment', () => {
    const aligned = () =>
      readSections(editor.state.doc).filter((s) => s.kind === 'text').map((s) => [s.key, s.align, s.html]);
    const cursorIn = (needle) => editor.commands.setTextSelection(posOf(needle) + 1);

    it('is read from the entry, which stays plain text', () => {
      const block = text('a', '<p>One</p>', { align: 'center' });
      expect(isPlainText(block, TEXT)).toBe(true);
      open([block, text('b', '<p>Two</p>')]);
      expect(aligned()).toEqual([['a', 'center', '<p>One</p>'], ['b', 'left', '<p>Two</p>']]);
    });

    it('changes all text up to the next block with only a cursor', () => {
      open([text('a', '<h2>One</h2><p>Two</p><ul><li><p>x</p></li></ul>'), card('hero'), text('b', '<p>Three</p>')]);
      cursorIn('Two');
      editor.commands.setSectionAlign('center');
      expect(currentAlign(editor.state)).toBe('center');
      expect(aligned()).toEqual([
        ['a', 'center', '<h2>One</h2><p>Two</p><ul><li><p>x</p></li></ul>'],
        ['b', 'left', '<p>Three</p>'],
      ]);
      editor.commands.undo();
      expect(aligned()[0][1]).toBe('left');
    });

    it('makes selected paragraphs a section of their own', () => {
      open([text('a', '<h2>One</h2><p>Two</p><p>Three</p>')]);
      editor.commands.setTextSelection({ from: posOf('One'), to: posOf('Two') + 1 });
      editor.commands.setSectionAlign('center');
      expect(aligned()).toEqual([['a', 'center', '<h2>One</h2><p>Two</p>'], [null, 'left', '<p>Three</p>']]);
      assignSectionKeys(editor);
      expect(aligned()[1][0]).toMatch(/^new-/);
      cursorIn('One');
      editor.commands.setSectionAlign('left');
      expect(aligned().map(([, align]) => align)).toEqual(['left', 'left']);
    });

    it('is taken over by new and pasted text, and kept by lists', () => {
      open([text('a', '<p>One</p><p>Two</p>', { align: 'center' })]);
      editor.commands.insertContentAt(posOf('Two') - 1, '<p>Pasted</p>');
      expect(aligned()).toEqual([['a', 'center', '<p>One</p><p>Pasted</p><p>Two</p>']]);
      const all = () => ({ from: posOf('One'), to: posOf('Two') + 1 });
      editor.chain().setTextSelection(all()).toggleBulletList().run();
      expect(aligned().map(([, align]) => align)).toEqual(['center']);
      editor.chain().setTextSelection(all()).toggleBulletList().run();
      expect(aligned().map(([, align, html]) => [align, html])).toEqual([
        ['center', '<p>One</p><p>Pasted</p><p>Two</p>'],
      ]);
    });

    it('ignores blank lines', () => {
      open([text('a', '<p>One</p><p></p><p>Two</p>')]);
      editor.commands.setTextSelection({ from: posOf('One'), to: posOf('One') + 1 });
      editor.commands.setSectionAlign('center');
      editor.commands.setTextSelection({ from: posOf('Two'), to: posOf('Two') + 1 });
      editor.commands.setSectionAlign('center');
      expect(aligned()).toEqual([['a', 'center', '<p>One</p><p></p><p>Two</p>']]);
    });

    it('is not offered for a selected block', () => {
      open([card('hero')]);
      editor.commands.setNodeSelection(posOfEmbed('hero'));
      expect(currentAlign(editor.state)).toBe(null);
    });
  });

  describe('background', () => {
    const on = (background, block) => ({ ...block, background });
    const colors = () =>
      readSections(editor.state.doc).map((s) => `${s.key ?? 'new'}:${s.background}`).join(' ');
    const select = (from, to) => editor.commands.setTextSelection({ from: posOf(from), to: posOf(to) + 1 });

    it('goes behind all that is selected, but not blocks with their own', () => {
      open([text('a', '<h2>One</h2>'), card('x'), text('b', '<p>Two</p>'), card('cta'), text('c', '<p>Three</p>')]);
      select('One', 'Three');
      expect(currentBackground(editor)).toBe('none');
      editor.commands.setBackground('light');
      expect(colors()).toBe('a:light x:light b:light cta:none c:light');
      expect(currentBackground(editor)).toBe('light');
      editor.commands.undo();
      expect(colors()).toBe('a:none x:none b:none cta:none c:none');
    });

    it('goes behind all text up to the next block with only a cursor', () => {
      open([text('a', '<h2>One</h2><p>Two</p>'), card('x'), text('b', '<p>Three</p>')]);
      editor.commands.setTextSelection(posOf('Two') + 1);
      editor.commands.setBackground('dark');
      expect(colors()).toBe('a:dark x:none b:none');
    });

    it('is not offered for a block with its own', () => {
      open([card('cta')]);
      editor.commands.setNodeSelection(posOfEmbed('cta'));
      expect(currentBackground(editor)).toBe(null);
      expect(editor.commands.setBackground('light')).toBe(false);
    });

    it('makes selected paragraphs a section of their own', () => {
      open([text('a', '<p>One</p><p>Two</p>')]);
      select('Two', 'Two');
      editor.commands.setBackground('light');
      expect(sections()).toEqual([['a', '<p>One</p>'], [null, '<p>Two</p>']]);
      expect(colors()).toBe('a:none new:light');
      select('One', 'Two');
      expect(currentBackground(editor)).toBe('mixed');
    });

    it('is taken by a block that moves into a band, and left behind outside of it', () => {
      open([on('light', text('a', '<p>One</p>')), on('light', card('x')), text('b', '<p>Two</p>'), text('c', '<p>Three</p>')]);
      moveNode(editor, posOfEmbed('x'), 1);
      expect(colors()).toBe('a:light b:none x:none c:none');
      moveNode(editor, posOfEmbed('x'), -1); // to the edge of the band
      expect(colors()).toBe('a:light x:none b:none c:none');
      editor.destroy();
      open([on('dark', text('a', '<p>One</p>')), on('dark', text('b', '<p>Two</p>')), card('x')]);
      moveNode(editor, posOfEmbed('x'), -1);
      expect(colors()).toBe('a:dark x:dark b:dark');
    });

    it('stays with a block that is a band by itself', () => {
      open([on('brand', card('x')), text('a', '<p>One</p>'), text('b', '<p>Two</p>')]);
      moveNode(editor, posOfEmbed('x'), 1);
      expect(colors()).toBe('a:none x:brand b:none');
    });

    it('goes on with new text and blocks, and with lists', () => {
      open([on('light', text('a', '<p>One</p><p>Two</p>')), card('cta')]);
      editor.commands.setTextSelection(posOf('Two') + 3);
      editor.chain().splitBlock().insertContent('Three').run();
      expect(colors()).toBe('a:light cta:none');
      editor.chain().setTextSelection({ from: posOf('One'), to: posOf('Three') + 1 }).toggleBulletList().run();
      editor.chain().setTextSelection({ from: posOf('One'), to: posOf('Three') + 1 }).toggleBulletList().run();
      expect(colors()).toBe('a:light cta:none');
      editor.commands.setTextSelection(posOf('One') + 3);
      insertEmbed(editor, { key: 'new-hero', type: 'cards' });
      expect(colors()).toBe('a:light new-hero:light new:light cta:none');
    });

    it('does not spread to text typed on a blank line outside of the band', () => {
      open([on('light', card('x')), card('cta')]);
      editor.commands.insertContentAt(posOfEmbed('cta') - 1, 'Hi');
      expect(colors()).toBe('x:light new:none cta:none');
    });
  });

  describe('text as a row', () => {
    const on = (background, block) => ({ ...block, background });
    const rowOf = (needle) => editor.state.doc.resolve(posOf(needle)).before(1);
    const press = (key, options) =>
      editor.view.someProp('handleKeyDown', (f) => f(editor.view, new KeyboardEvent('keydown', { key, ...options })));

    it('moves past paragraphs and blocks, and keeps its alignment', () => {
      open([text('a', '<p>One</p><p>Two</p>', { align: 'center' }), card('x'), text('b', '<p>Three</p>')]);
      moveNode(editor, rowOf('One'), 1);
      expect(sections()).toEqual([['a', '<p>Two</p><p>One</p>'], ['x', 'embed'], ['b', '<p>Three</p>']]);
      moveNode(editor, rowOf('One'), 1);
      expect(sections().map(([, html]) => html)).toEqual(['<p>Two</p>', 'embed', '<p>One</p>', '<p>Three</p>']);
      expect(readSections(editor.state.doc)[2].align).toBe('center');
      editor.commands.undo();
      editor.commands.undo();
      expect(sections()[0]).toEqual(['a', '<p>One</p><p>Two</p>']);
    });

    it('takes the background of the band it moves into, and leaves it behind', () => {
      const backgrounds = () => readSections(editor.state.doc).map((s) => s.background);
      open([text('a', '<p>One</p>'), on('dark', text('b', '<p>Two</p>')), on('dark', card('x')), text('c', '<p>Three</p>')]);
      moveNode(editor, rowOf('One'), 1);
      expect(backgrounds()).toEqual(['dark', 'dark', 'dark', 'none']);
      moveNode(editor, rowOf('One'), 1); // still beside the band
      expect(backgrounds()).toEqual(['dark', 'dark', 'dark', 'none']);
      moveNode(editor, rowOf('One'), 1);
      expect(sections().map(([key]) => key)).toEqual(['b', 'x', 'c', 'a']);
      expect(backgrounds()).toEqual(['dark', 'dark', 'none', 'none']);
    });

    it('is selected with Escape, and then moved, aligned or removed as a whole', () => {
      open([text('a', '<h2>One</h2><ul><li><p>Two</p></li></ul>')]);
      editor.commands.setTextSelection(posOf('Two') + 1);
      expect(press('Escape')).toBe(true);
      expect(editor.state.selection.node.type.name).toBe('bulletList');
      press('ArrowUp', { altKey: true });
      expect(sections()[0][1]).toMatch(/^<ul>.*<h2>One<\/h2>$/);
      expect(currentAlign(editor.state)).toBe('left');
      editor.commands.setSectionAlign('center');
      expect(readSections(editor.state.doc).map((s) => s.align)).toEqual(['center', 'left']);
      removeNode(editor, editor.state.selection.from);
      expect(sections().map(([, html]) => html)).toEqual(['<h2>One</h2>']);
      removeNode(editor, rowOf('One'));
      expect(sections()).toEqual([]);
      expect(nodeTypes()).toEqual(['paragraph']);
    });
  });

  describe('the full width line', () => {
    const flagged = () =>
      readSections(editor.state.doc).map((s) => (s.fullWidth ? `[${s.key}]` : s.key));
    const blocks = () => [
      card('hero'),
      text('a', '<p>One</p><p>Two</p>'),
      { ...card('b'), fullWidth: true },
      text('c', '<p>Three</p>'),
    ];

    it('is stored on what is below it', () => {
      open(blocks());
      expect(flagged()).toEqual(['hero', 'a', '[b]', 'c']);
    });

    it('stays where it is when blocks move past it', () => {
      open(blocks());
      moveNode(editor, posOfEmbed('b'), -1);
      expect(flagged()).toEqual(['hero', 'a', 'b', '[c]']);
    });

    it('moves up to the first thing beside the sidebar, not above it or a banner', () => {
      open(blocks());
      moveNode(editor, linePosition(editor.state.doc), -1);
      expect(flagged()).toEqual(['hero', 'a', '[null]', 'b', 'c']);
      expect(sections()[1]).toEqual(['a', '<p>One</p>']);
      expect(canMoveNode(editor, linePosition(editor.state.doc), -1)).toBe(false);
      expect(canBeLineAt(editor, posOfEmbed('hero'))).toBe(false);
    });

    it('is moved, ended and brought back from the menu of a row', () => {
      open(blocks());
      const at = (needle) => editor.state.doc.resolve(posOf(needle)).before(1);
      expect(fullWidthAction(editor, posOfEmbed('hero'))).toBe(null);
      expect(fullWidthAction(editor, at('One'))).toBe(null);
      expect(fullWidthAction(editor, posOfEmbed('b'))).toBe('end');
      expect(fullWidthAction(editor, at('Three'))).toBe('start');
      toggleFullWidth(editor, at('Three'));
      expect(flagged()).toEqual(['hero', 'a', 'b', '[c]']);
      toggleFullWidth(editor, at('Two'));
      expect(flagged()).toEqual(['hero', 'a', '[null]', 'b', 'c']);
      toggleFullWidth(editor, at('Two'));
      expect(flagged().join()).not.toContain('[');
    });

    it('is there only once, and has no background', () => {
      open([
        { ...card('x'), background: 'light' },
        { ...card('b'), background: 'light', fullWidth: true },
      ]);
      editor.commands.insertContentAt(editor.state.doc.content.size, { type: 'fullWidthLine' });
      expect(nodeTypes().filter((name) => name === 'fullWidthLine')).toHaveLength(1);
      expect(readSections(editor.state.doc).map((s) => s.background)).toEqual(['light', 'light']);
    });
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
    moveNode(editor, posOfEmbed('hero'), 1);
    expect(order()).toEqual(['<p>One</p>', 'hero', '<p>Two</p>', 'cta']);
    moveNode(editor, posOfEmbed('hero'), 1);
    expect(order()).toEqual(['<p>One</p><p>Two</p>', 'hero', 'cta']);
    moveNode(editor, posOfEmbed('hero'), -1);
    expect(order()).toEqual(['<p>One</p>', 'hero', '<p>Two</p>', 'cta']);
  });

  it('has nowhere to move a block that only blank lines separate from the edge', () => {
    open([card('hero'), text('a', '<p>One</p>'), card('cta')]);
    const { doc } = editor.state;
    expect(moveTarget(doc, posOfEmbed('hero'), -1)).toBeNull();
    expect(moveTarget(doc, posOfEmbed('cta'), 1)).toBeNull();
    moveNode(editor, posOfEmbed('hero'), -1);
    expect(editor.state.doc).toBe(doc);
  });

  it('undoes a removal without the edit just before it', () => {
    open([text('a', '<p>One</p>'), card('hero')]);
    editor.commands.insertContentAt(posOf('One') + 3, '!');
    removeNode(editor, posOfEmbed('hero'));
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

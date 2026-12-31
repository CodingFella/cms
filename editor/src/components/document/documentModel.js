// editor/src/components/document/documentModel.js
//
// The page body as one Tiptap document. Storage stays a list of block entries:
// each stretch of plain text is one entry of the page's text type, and every
// other content type is an embedded card. This module maps between the two and
// holds no React, so it can be tested without a browser.

import { Extension, Node, generateJSON, getHTMLFromFragment } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Fragment } from '@tiptap/pm/model';
import { NodeSelection, Plugin, PluginKey, Selection, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { styleHint } from '@/components/fields/richTextStyles';
import {
  BACKGROUND,
  NO_BACKGROUND,
  backgroundsOf,
  blockBackground,
  markMoved,
} from './blockBackground';
import { FULL_WIDTH_LINE, canBeLineAt, fullWidthLine, isFullWidthLine } from './fullWidthLine';
import { ALIGN_FIELD, SectionAlign, alignOf } from './sectionAlign';
import { selectIntoBlocks } from './selectIntoBlocks';
import { isEmpty as isEmptyText } from './sectionSettings';

const EMBED = 'embed';

/** Whether a node, by its type's name, has no text of its own to type in. */
const isSolid = (type) => type === EMBED || type === FULL_WIDTH_LINE;

/** Key for content with no entry yet; the entry is created on save. */
export function newKey() {
  return `new-${Math.random().toString(36).slice(2)}`;
}

/** The richText field that holds a text type's prose. */
export function textFieldOf(textType) {
  return Object.keys(textType?.schema.fields || {}).find(
    (name) => textType.schema.fields[name].type === 'richText',
  );
}

/**
 * Whether a block can be shown as plain text in the document. One with a
 * non-default setting (e.g. a wide column) or a partial-width cell stays a
 * card: as flowing text, there would be nowhere to see or change that. The
 * toolbar has buttons for the alignment, so that one doesn't count.
 */
export function isPlainText(block, textType) {
  if (!textType || block.entry?.content_type_id !== textType.id) return false;
  const textField = textFieldOf(textType);
  return (
    block.span === 12 &&
    Object.entries(textType.schema.fields).every(([name, field]) => {
      const value = block.entry.fields?.[name];
      return (
        name === textField || name === ALIGN_FIELD || value === undefined || value === '' || value === field.default
      );
    })
  );
}

/**
 * Where the document needs an empty paragraph so there is always somewhere to
 * type: before a leading embed, between two embeds, and at the end. The full width
 * line counts as an embed.
 * @param {string[]} types - Names of the top-level nodes
 * @returns {number[]} indexes to insert before, ascending
 */
function missingParagraphs(types) {
  const gaps = types.flatMap((type, i) =>
    isSolid(type) && (i === 0 || isSolid(types[i - 1])) ? [i] : [],
  );
  return types.at(-1) === 'paragraph' ? gaps : [...gaps, types.length];
}

/** Build the document's initial JSON from resolved blocks. */
export function toDocument(blocks, textType, extensions) {
  const textField = textFieldOf(textType);
  function nodesOf(block) {
    const background = block.background || NO_BACKGROUND;
    if (!isPlainText(block, textType)) {
      return [{ type: EMBED, attrs: { key: block.id, [BACKGROUND]: background } }];
    }
    const html = block.entry.fields?.[textField];
    if (!html) return [];
    return generateJSON(html, extensions).content.map((node) => ({
      ...node,
      attrs: {
        ...node.attrs,
        sectionKey: block.id,
        align: block.entry.fields[ALIGN_FIELD] || 'left',
        [BACKGROUND]: background,
      },
    }));
  }

  const hasLine = extensions.some(({ name }) => name === FULL_WIDTH_LINE);
  const nodes = blocks.flatMap((block) => {
    const nodes = nodesOf(block);
    return hasLine && block.fullWidth ? [{ type: FULL_WIDTH_LINE }, ...nodes] : nodes;
  });
  return withParagraphs(nodes);
}

function withParagraphs(nodes) {
  for (const index of missingParagraphs(nodes.map((n) => n.type)).reverse()) {
    nodes.splice(index, 0, { type: 'paragraph' });
  }
  return { type: 'doc', content: nodes };
}

/**
 * Build the initial JSON for a content field (server/src/content.js).
 * @param {{ key: string, text?: string, type?: string }[]} parts
 */
export function contentToDocument(parts, extensions) {
  return withParagraphs(
    parts.flatMap(({ key, text, type }) => {
      if (type) return [{ type: EMBED, attrs: { key, type } }];
      return text ? generateJSON(text, extensions).content : [];
    }),
  );
}

/** HTML as the editor would write it. */
export function normalizeHtml(html, { schema, extensionManager }) {
  const doc = schema.nodeFromJSON(generateJSON(html, extensionManager.extensions));
  return getHTMLFromFragment(doc.content, schema);
}

/** Whether something in a block belongs to a document of its own (ContentField). */
function isInNestedDocument(target, editor) {
  const closest = (element) => element?.closest?.('[data-document]');
  const own = closest(editor.view.dom);
  const at = closest(target?.nodeType === 3 ? target.parentElement : target);
  return !!at && at !== own && !!own?.contains(at);
}

/** A top-level node's section; wrapping text in a list moves the key inside. */
function sectionKeyOf(node) {
  let key = node.attrs.sectionKey || null;
  node.descendants((child) => {
    key ||= child.attrs.sectionKey || null;
    return !key;
  });
  return key;
}

/**
 * Split the document into the sections it is stored as. Consecutive text
 * belongs to one section until text from another existing entry starts, so
 * entries the editor didn't touch keep their boundaries. Text with no entry
 * joins its neighbour; `key` is null when a stretch has none at all. Text that
 * is aligned otherwise, or has another background, is a section of its own; the
 * first one keeps the entry.
 *
 * @param {import('@tiptap/pm/model').Node} doc
 * @returns {{ kind: 'text'|'embed', key: string|null, type?: string,
 *   background: string, fullWidth?: true, html?: string, align?: 'left'|'center',
 *   positions?: number[] }[]} `fullWidth`: on the one right below the full width line
 */
export function readSections(doc) {
  const sections = [];
  const used = new Set();
  let text = null;
  const backgrounds = backgroundsOf(doc);

  doc.forEach((node, pos, index) => {
    if (isFullWidthLine(node)) {
      text = null;
      sections.push({ kind: 'line' });
      return;
    }
    if (node.type.name === EMBED) {
      text = null;
      sections.push({
        kind: 'embed',
        key: node.attrs.key,
        type: node.attrs.type,
        background: backgrounds[index],
      });
      return;
    }
    let key = sectionKeyOf(node);
    if (used.has(key)) key = null; // pasted or moved away from its section
    // Blank lines don't separate text, whatever their own alignment is.
    const isBlank = text?.nodes.every(isEmptyText);
    const align = text && isEmptyText(node) ? text.align : alignOf(node);
    const background = text && isEmptyText(node) ? text.background : backgrounds[index];
    if (isBlank) Object.assign(text, { align, background });
    if (
      !text ||
      (key && text.key) ||
      align !== text.align ||
      background !== text.background
    ) {
      text = { kind: 'text', key, align, background, nodes: [], positions: [] };
      sections.push(text);
    }
    text.key ||= key;
    if (key) used.add(key);
    text.nodes.push(node);
    text.positions.push(pos);
  });

  const filled = sections.flatMap((section) => {
    if (section.kind !== 'text') return [section];
    const { nodes, ...rest } = section;
    const start = nodes.findIndex((n) => !isEmptyText(n));
    if (start === -1) return [];
    const end = nodes.findLastIndex((n) => !isEmptyText(n)) + 1;
    const html = getHTMLFromFragment(
      Fragment.fromArray(nodes.slice(start, end)),
      doc.type.schema,
    );
    return [{ ...rest, html }];
  });
  return filled.flatMap((section, i) => {
    if (section.kind === 'line') return [];
    return [filled[i - 1]?.kind === 'line' ? { ...section, fullWidth: true } : section];
  });
}

/** Give text that has no entry yet a key, so later saves find it again. */
export function assignSectionKeys(editor) {
  const { tr } = editor.state;
  for (const section of readSections(editor.state.doc)) {
    if (section.kind !== 'text' || section.key) continue;
    const key = newKey();
    for (const pos of section.positions) tr.setNodeAttribute(pos, 'sectionKey', key);
  }
  if (tr.docChanged) {
    editor.view.dispatch(tr.setMeta('addToHistory', false).setMeta('preventUpdate', true));
  }
}

/** Keys of the embedded blocks, in document order. */
export function embedKeys(doc) {
  return readSections(doc)
    .filter((s) => s.kind === 'embed')
    .map((s) => s.key);
}

/** The same with the full width line. */
function solidKeys(doc) {
  const keys = [];
  doc.forEach((node) => isSolid(node.type.name) && keys.push(node.attrs.key));
  return keys;
}

/**
 * Insert an embedded block at the cursor, or at the end of the document. An
 * empty paragraph is replaced; from inside a list or quote it goes below.
 */
export function insertEmbed(editor, attrs, { atEnd = false } = {}) {
  const { state } = editor;
  const { tr, schema, doc } = state;
  const index = atEnd ? doc.childCount - 1 : state.selection.$from.index(0);
  const embed = schema.nodes[EMBED].create({ ...attrs, [BACKGROUND]: backgroundsOf(doc)[index] });
  const node = doc.child(index);
  let from = 0;
  for (let i = 0; i < index; i++) from += doc.child(i).nodeSize;
  const to = from + node.nodeSize;

  if (isEmptyText(node)) tr.replaceWith(from, to, embed);
  else tr.insert(to, embed);
  editor.view.dispatch(tr);

  // Leave the cursor after the block, then hand focus to its first field.
  // Look the block up again: adding it may have added blank lines around it.
  let pos;
  editor.state.doc.forEach((child, offset) => {
    if (child.attrs.key === attrs.key) pos = offset;
  });
  const after = editor.state.doc.resolve(pos + embed.nodeSize);
  editor.view.dispatch(editor.state.tr.setSelection(Selection.near(after)));
  requestAnimationFrame(() => {
    if (editor.isDestroyed) return;
    editor.view
      .nodeDOM(pos)
      ?.querySelector?.('input, textarea, select, [contenteditable="true"]')
      ?.focus();
  });
}

/**
 * Positions of surplus empty paragraphs: all but one wherever nothing else
 * stands between two embeds, or between an embed and the document's edge. The full
 * width line counts as an embed.
 */
function spareBlanks(doc) {
  const spare = [];
  let run = []; // null once the current stretch has real content
  const endRun = () => {
    if (run) spare.push(...run.slice(1));
    run = [];
  };
  doc.forEach((node, pos) => {
    if (isSolid(node.type.name)) endRun();
    else if (node.type.name === 'paragraph' && isEmptyText(node)) run?.push(pos);
    else run = null;
  });
  endRun();
  return spare;
}

/** Tags each top-level text node with the entry it came from. Never in HTML. */
const SectionKey = Extension.create({
  name: 'sectionKey',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote'],
        attributes: {
          sectionKey: { default: null, rendered: false, parseHTML: () => null },
        },
      },
    ];
  },
});

/** Where an embed, or the full width line, is in the document; undefined if it isn't. */
export function embedPosition(doc, key) {
  let found;
  doc.forEach((node, pos) => {
    if (isSolid(node.type.name) && node.attrs.key === key) found = pos;
  });
  return found;
}

/**
 * Where the top-level node at `pos` goes when moved one step: past the next paragraph,
 * heading, list or block. Blank lines don't count as a step.
 * @param {-1|1} direction
 * @returns {number|null} its new position, or null with nothing to move past
 */
export function moveTarget(doc, pos, direction) {
  const size = doc.nodeAt(pos).nodeSize;
  let target = pos;
  for (;;) {
    const next =
      direction < 0 ? doc.resolve(target).nodeBefore : doc.resolve(target + size).nodeAfter;
    if (!next) return null;
    target += direction * next.nodeSize;
    if (!isEmptyText(next)) return target;
  }
}

/** Where moveNode puts the node at `pos`, or null. The full width line stays below something. */
function targetOf(editor, pos, direction) {
  const { doc } = editor.state;
  const target = moveTarget(doc, pos, direction);
  const isStuck = target !== null && isFullWidthLine(doc.nodeAt(pos)) && !canBeLineAt(editor, target);
  return isStuck ? null : target;
}

export const canMoveNode = (editor, pos, direction) => targetOf(editor, pos, direction) !== null;

/** Move the top-level node at `pos` one step (see moveTarget) and select it. */
export function moveNode(editor, pos, direction) {
  const target = targetOf(editor, pos, direction);
  if (target !== null) placeNode(editor, pos, target);
}

/**
 * Move the top-level node at `pos` and select it.
 * @param {number} target - Its new position, counted without the node itself
 */
export function placeNode(editor, pos, target) {
  const { doc, tr } = editor.state;
  const node = doc.nodeAt(pos);
  tr.delete(pos, pos + node.nodeSize).insert(target, node);
  tr.setSelection(NodeSelection.create(tr.doc, target));
  editor.view.dispatch(markMoved(tr).scrollIntoView());
}

/** Remove the top-level node at `pos`, as a step of its own for undo. */
export function removeNode(editor, pos) {
  const { doc, tr } = editor.state;
  editor.view.dispatch(closeHistory(tr.delete(pos, pos + doc.nodeAt(pos).nodeSize)));
}

/** Whether a block, or a paragraph, heading, list or quote, is selected as a whole. */
const isRowSelected = ({ selection }) =>
  selection instanceof NodeSelection && selection.$from.depth === 0;

/** Alt+Up and Alt+Down: move the selected row. */
function moveSelected(editor, direction) {
  const { selection } = editor.state;
  if (!isRowSelected(editor.state)) return false;
  moveNode(editor, selection.from, direction);
  return true;
}

/**
 * Extensions that turn a rich text editor into the page document.
 * @param {Object}   opts
 * @param {Function} opts.nodeView - Tiptap node view for embedded blocks
 * @param {(key: string) => boolean} opts.isKnown - Whether an embed belongs to
 *   this page. Others (pasted from another page) are dropped, since an entry
 *   can only live in one place.
 * @param {Object[]} [opts.backgrounds] - The colors that can go behind blocks
 * @param {(node) => boolean} [opts.hasOwnBackground] - See blockBackground
 * @param {Object}   [opts.line]    - The options of fullWidthLine; none leaves it out
 */
export function documentExtensions({
  nodeView,
  isKnown,
  backgrounds = [],
  hasOwnBackground = () => false,
  line,
}) {
  const Doc = Node.create({
    name: 'doc',
    topNode: true,
    content: `(block | ${EMBED}${line ? ` | ${FULL_WIDTH_LINE}` : ''})+`,
  });

  const Embed = Node.create({
    name: EMBED,
    atom: true,
    draggable: true,
    // `type` is only set for a block added in this session (no entry yet).
    addAttributes() {
      return {
        key: { default: null, parseHTML: (el) => el.getAttribute('data-embed') },
        type: { default: null, parseHTML: (el) => el.getAttribute('data-type') },
      };
    },
    parseHTML: () => [{ tag: 'div[data-embed]' }],
    renderHTML: ({ node }) => [
      'div',
      { 'data-embed': node.attrs.key, 'data-type': node.attrs.type },
    ],
    // A document inside of a block handles its own events, unless something of this one is
    // dragged over it.
    addNodeView: () =>
      nodeView &&
      ((props) => {
        const view = nodeView(props);
        const stopEvent = view.stopEvent?.bind(view);
        view.stopEvent = (event) =>
          (!props.editor.view.dragging && isInNestedDocument(event.target, props.editor)) ||
          !!stopEvent?.(event);
        return view;
      }),
    addKeyboardShortcuts() {
      return {
        'Alt-ArrowUp': () => moveSelected(this.editor, -1),
        'Alt-ArrowDown': () => moveSelected(this.editor, 1),
        // Select the text at the cursor as a whole, for the keys above.
        Escape: () => {
          const { $from } = this.editor.state.selection;
          if (!$from.depth || isEmptyText($from.node(1))) return false;
          return this.editor.commands.setNodeSelection($from.before(1));
        },
        // Start writing below a selected row.
        Enter: () => {
          const { selection, tr, schema } = this.editor.state;
          if (!isRowSelected(this.editor.state)) return false;
          tr.insert(selection.to, schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.create(tr.doc, selection.to + 1));
          this.editor.view.dispatch(tr.scrollIntoView());
          return true;
        },
      };
    },
    addProseMirrorPlugins() {
      return [
        selectIntoBlocks(EMBED),
        new Plugin({
          key: new PluginKey('embedRules'),
          props: {
            // Typing must not replace a selected row; Backspace deletes it.
            handleTextInput: ({ state }) => isRowSelected(state),
          },
          appendTransaction(transactions, oldState, state) {
            if (!transactions.some((t) => t.docChanged)) return null;
            const { tr, schema } = state;

            // An entry appears once: drop copies and other pages' blocks.
            const seen = new Set();
            const drop = [];
            state.doc.forEach((node, pos) => {
              if (node.type.name !== EMBED) return;
              const { key } = node.attrs;
              if (seen.has(key) || !isKnown(key)) drop.push([pos, pos + node.nodeSize]);
              seen.add(key);
            });
            for (const [from, to] of drop.reverse()) tr.delete(from, to);

            // A moved or removed block leaves its blank lines behind.
            if (solidKeys(oldState.doc).join() !== solidKeys(tr.doc).join()) {
              for (const pos of spareBlanks(tr.doc).reverse()) tr.delete(pos, pos + 2);
            }

            const types = [];
            const starts = [];
            tr.doc.forEach((node, pos) => {
              types.push(node.type.name);
              starts.push(pos);
            });
            starts.push(tr.doc.content.size);
            for (const index of missingParagraphs(types).reverse()) {
              tr.insert(starts[index], schema.nodes.paragraph.create());
            }
            return tr.docChanged ? tr : null;
          },
        }),
      ];
    },
  });

  // Placeholder marks only the line with the cursor. An empty heading or
  // lead is always named, or it would be an unexplained gap. (Placeholder's `showOnlyCurrent:
  // false` could do this, but would hint on every blank line too.)
  const StyleHints = Extension.create({
    name: 'styleHints',
    addProseMirrorPlugins() {
      const { editor } = this;
      return [
        new Plugin({
          key: new PluginKey('styleHints'),
          props: {
            decorations({ doc }) {
              if (!editor.isEditable) return null;
              const hints = [];
              doc.forEach((node, pos) => {
                const hint = styleHint(node);
                if (!hint || node.content.size) return;
                hints.push(
                  Decoration.node(pos, pos + node.nodeSize, {
                    class: 'is-empty',
                    'data-placeholder': hint,
                  }),
                );
              });
              return DecorationSet.create(doc, hints);
            },
          },
        }),
      ];
    },
  });

  return [
    Doc,
    SectionKey,
    SectionAlign,
    blockBackground({ backgrounds, hasOwn: hasOwnBackground }),
    Embed,
    ...(line ? [fullWidthLine(line)] : []),
    StyleHints,
  ];
}

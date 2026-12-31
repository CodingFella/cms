// editor/src/components/document/fullWidthLine.js
//
// The line in the page document where the full width starts: what is below it goes
// below the sidebar too. It is a node of its own, so it stays where it is when blocks
// move. There is at most one. It is stored on the row below it ({ row, fullWidth: true }).

import { Node } from '@tiptap/core';
import { closeHistory } from '@tiptap/pm/history';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { isEmpty, topNodes } from './sectionSettings';

export const FULL_WIDTH_LINE = 'fullWidthLine';
/** Its key, as blocks have one, for its menu. */
export const FULL_WIDTH_KEY = 'full-width-line';

export const isFullWidthLine = (node) => node.type.name === FULL_WIDTH_LINE;

/** Where the line is; undefined without one. */
export const linePosition = (doc) => topNodes(doc).find(({ node }) => isFullWidthLine(node))?.pos;

/** What the page has, without the line, blank lines, and the banners at its top, which are always full width. */
function columnNodes(doc, isBanner) {
  const filled = topNodes(doc).filter(({ node }) => !isEmpty(node) && !isFullWidthLine(node));
  const first = filled.findIndex(({ node }) => !isBanner(node));
  return first < 0 ? [] : filled.slice(first);
}

const optionsOf = (editor) => editor.storage[FULL_WIDTH_LINE];

/** Whether the line can be at a position: something must stay beside the sidebar. */
export function canBeLineAt(editor, pos) {
  const [first] = columnNodes(editor.state.doc, optionsOf(editor).isBanner);
  return !!first && first.pos < pos;
}

/**
 * What the menu of the row at `pos` offers: 'start' the full width there, 'end' it, or
 * null for the first row, a banner, and a document without this line.
 */
export function fullWidthAction(editor, pos) {
  if (!optionsOf(editor) || !canBeLineAt(editor, pos)) return null;
  const { doc } = editor.state;
  const above = topNodes(doc).findLast(({ node, pos: at }) => at < pos && !isEmpty(node));
  return isFullWidthLine(above.node) ? 'end' : 'start';
}

/** Put the line above the row at `pos`, or take it away. One step for undo. */
export function toggleFullWidth(editor, pos) {
  const action = fullWidthAction(editor, pos);
  if (!action) return;
  const { doc, tr, schema } = editor.state;
  const old = linePosition(doc);
  if (action === 'start') tr.insert(pos, schema.nodes[FULL_WIDTH_LINE].create());
  if (old !== undefined) {
    const at = action === 'start' && old >= pos ? old + 1 : old;
    tr.delete(at, at + 1);
  }
  editor.view.dispatch(closeHistory(tr));
}

/** Why the line changes nothing on the page as it is, or null. */
export function idleReason(editor, hasSidebar) {
  const { doc } = editor.state;
  const at = linePosition(doc);
  if (hasSidebar === false) return 'this page has no sidebar';
  if (at === undefined) return null;
  if (!canBeLineAt(editor, at)) return 'needs something above it';
  const hasBelow = topNodes(doc).some(({ node, pos }) => pos > at && !isEmpty(node));
  return hasBelow ? null : 'nothing is below it';
}

/**
 * @param {Function} nodeView - Tiptap node view
 * @param {(node) => boolean} isBanner - Whether an embed goes full width at the top
 */
export const fullWidthLine = ({ nodeView, isBanner = () => false }) =>
  Node.create({
    name: FULL_WIDTH_LINE,
    atom: true,
    draggable: true,
    addStorage: () => ({ isBanner }),
    addAttributes: () => ({ key: { default: FULL_WIDTH_KEY, rendered: false } }),
    parseHTML: () => [{ tag: 'div[data-full-width-line]' }],
    renderHTML: () => ['div', { 'data-full-width-line': '' }],
    addNodeView: () => nodeView,
    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey(FULL_WIDTH_LINE),
          appendTransaction(transactions, oldState, { doc, tr }) {
            if (!transactions.some((t) => t.docChanged)) return null;
            const lines = topNodes(doc).filter(({ node }) => isFullWidthLine(node));
            // A pasted copy
            for (const { pos } of lines.slice(1).reverse()) tr.delete(pos, pos + 1);

            // Dropped above everything: it goes below the first thing beside the sidebar.
            const isDrop = transactions.some((t) => t.getMeta('uiEvent') === 'drop');
            const [first] = columnNodes(doc, isBanner);
            if (isDrop && first && lines[0]?.pos < first.pos) {
              const { pos } = lines[0];
              tr.delete(pos, pos + 1).insert(first.pos + first.node.nodeSize - 1, lines[0].node);
            }
            return tr.docChanged ? tr : null;
          },
        }),
      ];
    },
  });

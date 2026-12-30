// editor/src/components/document/sectionSettings.js
//
// Settings of a whole text section or block in the page document, such as the
// alignment. Each top-level node has them as attributes, which never reach the HTML.

import { NodeSelection } from '@tiptap/pm/state';

export const TEXT_NODES = ['paragraph', 'heading', 'bulletList', 'orderedList', 'blockquote'];
export const isText = (node) => TEXT_NODES.includes(node.type.name);
export const isEmpty = (node) => node.isTextblock && node.content.size === 0;

/** A top-level node's own setting; wrapping text in a list moves it inside. */
export function ownSetting(node, name) {
  let value = node.attrs[name] || null;
  if (!isText(node)) return value;
  node.descendants((child) => {
    value ||= child.attrs[name] || null;
    return !value;
  });
  return value;
}

/** Give a node a setting, also inside of it, so that it stays when a list is taken apart. */
export function setSetting(tr, node, pos, name, value) {
  if (node.attrs[name] !== value) tr.setNodeAttribute(pos, name, value);
  if (!isText(node)) return;
  node.descendants((child, offset) => {
    if (isText(child) && child.attrs[name] !== value) {
      tr.setNodeAttribute(pos + 1 + offset, name, value);
    }
  });
}

/** The top-level nodes with their positions. */
export function topNodes(doc) {
  const nodes = [];
  doc.forEach((node, pos) => nodes.push({ node, pos }));
  return nodes;
}

/**
 * Which top-level nodes are selected, as [first, last] indexes. A selection that
 * only touches the start or end of a paragraph leaves it out: it gets there by
 * triple-clicking the paragraph above, or by dragging into a block.
 */
export function selectedRange({ doc, selection }) {
  const { $from, $to, empty } = selection;
  let first = Math.min($from.index(0), doc.childCount - 1);
  // Around a whole row, the end is before the next one.
  if (selection instanceof NodeSelection) return [first, first];
  let last = Math.min($to.index(0), doc.childCount - 1);
  if (!empty && last > first && $to.depth === 1 && $to.pos === $to.start(1)) last--;
  if (!empty && last > first && $from.depth === 1 && $from.pos === $from.end(1)) first++;
  return [first, last];
}

// editor/src/components/document/blockBackground.js
//
// Colors behind the blocks of a page. Each top-level node has one, and neighbors
// with the same color are one band. It is stored in the page's list of blocks
// ({ row, background }), because it belongs to the page and not to the block.

import { Extension } from '@tiptap/core';
import { NodeSelection, Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
  TEXT_NODES,
  isEmpty,
  isText,
  ownSetting,
  selectedRange,
  setSetting,
  topNodes,
} from './sectionSettings';

/** The attribute, and the key in the page's list of blocks. */
export const BACKGROUND = 'background';
export const NO_BACKGROUND = 'none';

const EMBED = 'embed';
const key = new PluginKey('blockBackground');

/** The nearest node with content before (-1) or after (1) `at`; -1 without one. */
function neighbor(nodes, at, direction) {
  let i = at + direction;
  while (nodes[i] && isEmpty(nodes[i].node)) i += direction;
  return nodes[i] ? i : -1;
}

/**
 * The background of every top-level node. A blank line between two blocks of a
 * band is in it, and one below colored text goes on with that color.
 * @returns {string[]}
 */
export function backgroundsOf(doc) {
  const nodes = topNodes(doc);
  const own = nodes.map(({ node }) => ownSetting(node, BACKGROUND));
  return nodes.map(({ node }, i) => {
    if (!isEmpty(node)) return own[i] || NO_BACKGROUND;
    const before = neighbor(nodes, i, -1);
    const after = neighbor(nodes, i, 1);
    const above = own[before] || NO_BACKGROUND;
    if (above === (own[after] || NO_BACKGROUND)) return above;
    return own[i] || (before !== -1 && isText(nodes[before].node) ? above : NO_BACKGROUND);
  });
}

/** The background of the top-level node at `pos`. */
export const backgroundAt = (doc, pos) => backgroundsOf(doc)[doc.resolve(pos).index(0)];

/** Runs of nodes with the same color, blank lines at their ends left out. */
function bandsOf(doc) {
  const nodes = topNodes(doc);
  const colors = backgroundsOf(doc);
  const bands = [];
  let last = null;
  nodes.forEach((item, i) => {
    if (isEmpty(item.node)) return;
    const color = colors[i];
    if (color === NO_BACKGROUND) last = null;
    else if (last?.color === color) last.to = i;
    else bands.push((last = { color, from: i, to: i }));
  });
  return bands.map(({ color, from, to }) => ({ color, nodes: nodes.slice(from, to + 1) }));
}

/**
 * What a color would go behind: the selected blocks and paragraphs, or with only
 * a cursor, all text around it up to the next block or another color.
 */
function targetsOf(state, hasOwn) {
  const { doc, selection } = state;
  const nodes = topNodes(doc);
  let [first, last] = selectedRange(state);

  if (selection.empty) {
    const colors = backgroundsOf(doc);
    const belongs = (i) => nodes[i] && isText(nodes[i].node) && colors[i] === colors[first];
    while (belongs(first - 1)) first--;
    while (belongs(last + 1)) last++;
  }
  const targets = nodes
    .slice(first, last + 1)
    .filter(({ node }) => isText(node) || (node.type.name === EMBED && !hasOwn(node)));
  // Blank lines go with what is around them, unless there is nothing else.
  const filled = targets.filter(({ node }) => !isEmpty(node));
  return filled.length ? filled : targets;
}

/**
 * The background of what is selected: a color, 'none', 'mixed', or null when it
 * can't have one.
 */
export function currentBackground(editor) {
  const { hasOwn } = editor.storage.blockBackground;
  const targets = targetsOf(editor.state, hasOwn);
  if (!targets.length) return null;
  const colors = backgroundsOf(editor.state.doc);
  const all = topNodes(editor.state.doc);
  const found = new Set(targets.map(({ pos }) => colors[all.findIndex((item) => item.pos === pos)]));
  return found.size > 1 ? 'mixed' : [...found][0];
}

/** Show what the button would change, while it is pointed at. */
export function showBackgroundTargets(editor, shown) {
  if (editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(key, { shown }).setMeta('addToHistory', false));
}

/** Mark a transaction that moves the block it selects (see `settle`). */
export const markMoved = (tr) => tr.setMeta(key, { moved: true });

/**
 * Decide the color of what is new or was moved:
 * - between two blocks of one color, it takes that color, so a band stays whole
 * - a block moved out of a band leaves the color behind; one that was a band by
 *   itself keeps it
 * - other new text goes on with the color at the cursor
 */
function settle(tr, oldState, moved, hasOwn) {
  const nodes = topNodes(tr.doc);
  const colors = nodes.map(({ node }) => ownSetting(node, BACKGROUND));
  const colorAt = (i) => colors[i] || NO_BACKGROUND;
  const oldNodes = oldState.doc;
  const atCursor = backgroundsOf(oldNodes)[
    Math.min(oldState.selection.$from.index(0), oldNodes.childCount - 1)
  ];
  const wasAlone = (block) =>
    bandsOf(oldNodes).some(
      ({ nodes: [{ node }, ...others] }) =>
        !others.length && (isText(node) ? node.eq(block) : node.attrs.key === block.attrs.key),
    );

  nodes.forEach(({ node, pos }, i) => {
    if (!isText(node) && node.type.name !== EMBED) return; // the full width line
    const above = colorAt(neighbor(nodes, i, -1));
    const below = colorAt(neighbor(nodes, i, 1));
    const own = colors[i];
    let color = own;
    if (node.type.name === EMBED && hasOwn(node)) {
      color = NO_BACKGROUND;
    } else if (isEmpty(node)) {
      if (above === below) color = above;
    } else if (pos === moved) {
      const stays = wasAlone(node) || own === above || own === below;
      if (above === below && above !== NO_BACKGROUND) color = above;
      else if (above === below) color = wasAlone(node) ? own : NO_BACKGROUND;
      else if (!stays) color = NO_BACKGROUND;
    } else if (!own) {
      color = above === below ? above : atCursor;
    }
    colors[i] = color;
    // A block without the attribute has none, which needs no edit.
    if (color && !(color === NO_BACKGROUND && !own)) setSetting(tr, node, pos, BACKGROUND, color);
  });
}

/**
 * @param {Object[]} backgrounds - [{ value, label, color }]
 * @param {(node) => boolean} hasOwn - Whether an embed's type has a background of
 *   its own, such as a hero
 */
export const blockBackground = ({ backgrounds, hasOwn }) =>
  Extension.create({
    name: 'blockBackground',

    addStorage: () => ({ hasOwn }),

    addGlobalAttributes() {
      return [
        {
          types: [...TEXT_NODES, EMBED],
          attributes: { [BACKGROUND]: { default: null, rendered: false, parseHTML: () => null } },
        },
      ];
    },

    addCommands() {
      return {
        setBackground:
          (color) =>
          ({ state, tr, dispatch }) => {
            const targets = targetsOf(state, hasOwn);
            if (!targets.length) return false;
            if (dispatch) {
              for (const { node, pos } of targets) setSetting(tr, node, pos, BACKGROUND, color);
            }
            return true;
          },
      };
    },

    addProseMirrorPlugins() {
      return [
        new Plugin({
          key,
          state: {
            init: () => false,
            apply: (tr, shown) => tr.getMeta(key)?.shown ?? shown,
          },
          appendTransaction(transactions, oldState, state) {
            if (!transactions.some((t) => t.docChanged)) return null;
            const isMove = transactions.some(
              (t) => t.getMeta(key)?.moved || t.getMeta('uiEvent') === 'drop',
            );
            const { tr, selection } = state;
            const moved = isMove && selection instanceof NodeSelection ? selection.from : null;
            settle(tr, oldState, moved, hasOwn);
            return tr.docChanged ? tr : null;
          },
          props: {
            decorations(state) {
              const marks = [];
              const mark = ({ node, pos }, attrs) =>
                marks.push(Decoration.node(pos, pos + node.nodeSize, attrs));
              for (const band of bandsOf(state.doc)) {
                const { color, label } = backgrounds.find((b) => b.value === band.color) || {};
                band.nodes.forEach((item, i) =>
                  mark(item, {
                    class: i ? 'in-band' : 'in-band is-band-start',
                    style: `--band: ${color || 'currentColor'}`,
                    ...(i ? {} : { 'data-band': label || band.color }),
                  }),
                );
              }
              if (key.getState(state)) {
                for (const item of targetsOf(state, hasOwn)) mark(item, { class: 'is-align-target' });
              }
              return DecorationSet.create(state.doc, marks);
            },
          },
        }),
      ];
    },
  });

// editor/src/components/document/sectionAlign.js
//
// Left or centered text in the page document. Alignment is a setting of a text
// section, stored in its entry and never in the HTML. While editing, each
// top-level text node has it as an attribute, so that aligning part of a section
// makes that part a section of its own (see readSections in documentModel.js).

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

/** The text type's setting that holds it. */
export const ALIGN_FIELD = 'align';

/** 'left' or 'center' */
export const alignOf = (node) => ownSetting(node, ALIGN_FIELD) || 'left';

/**
 * What the buttons change: the selected paragraphs, or with only a cursor, the
 * whole section around it: up to the next block or text aligned otherwise.
 * @returns {{ node: import('@tiptap/pm/model').Node, pos: number }[]}
 */
export function alignTargets(state) {
  if (state.selection instanceof NodeSelection) return [];
  const nodes = topNodes(state.doc);
  let [first, last] = selectedRange(state);

  if (state.selection.empty) {
    const align = alignOf(nodes[first].node);
    const belongs = (at) =>
      nodes[at] && isText(nodes[at].node) && (isEmpty(nodes[at].node) || alignOf(nodes[at].node) === align);
    while (belongs(first - 1)) first--;
    while (belongs(last + 1)) last++;
  }
  return nodes.slice(first, last + 1).filter(({ node }) => isText(node));
}

/** The alignment at the cursor; null where there is nothing to align. */
export function currentAlign(state) {
  const targets = alignTargets(state);
  if (!targets.length) return null;
  const { pos } = targets[0];
  const start = state.selection.$from.depth ? state.selection.$from.before(1) : pos;
  return alignOf((targets.find((t) => t.pos === start) || targets[0]).node);
}

const key = new PluginKey('sectionAlign');

/** Show which text the buttons would change, while they are pointed at. */
export function showAlignTargets(editor, shown) {
  if (editor.isDestroyed) return;
  editor.view.dispatch(editor.state.tr.setMeta(key, shown).setMeta('addToHistory', false));
}

export const SectionAlign = Extension.create({
  name: 'sectionAlign',

  addGlobalAttributes() {
    return [
      {
        types: TEXT_NODES,
        attributes: { align: { default: null, rendered: false, parseHTML: () => null } },
      },
    ];
  },

  addCommands() {
    return {
      setSectionAlign:
        (align) =>
        ({ state, tr, dispatch }) => {
          const targets = alignTargets(state);
          if (!targets.length) return false;
          if (dispatch) for (const { node, pos } of targets) setSetting(tr, node, pos, ALIGN_FIELD, align);
          return true;
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Shift-l': () => this.editor.commands.setSectionAlign('left'),
      'Mod-Shift-e': () => this.editor.commands.setSectionAlign('center'),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: () => false,
          apply: (tr, shown) => tr.getMeta(key) ?? shown,
        },
        // Pasted and new text has no alignment yet: it takes that of the text beside it.
        appendTransaction(transactions, oldState, { doc, tr }) {
          if (!transactions.some((t) => t.docChanged)) return null;
          const nodes = [];
          doc.forEach((node, pos) => nodes.push({ node, pos, align: isText(node) ? ownSetting(node, ALIGN_FIELD) : null }));
          const spread = (from, to) => {
            if (from && to && isText(from.node) && isText(to.node)) to.align ||= from.align;
          };
          for (let i = 1; i < nodes.length; i++) spread(nodes[i - 1], nodes[i]);
          for (let i = nodes.length - 1; i > 0; i--) spread(nodes[i], nodes[i - 1]);
          // Taking a list apart resets its text, so then the alignment is the one from before.
          const { $from } = oldState.selection;
          const before = oldState.doc.maybeChild($from.index(0));
          for (const item of nodes) {
            if (isText(item.node) && !isEmpty(item.node)) item.align ||= before && alignOf(before);
          }
          for (const { node, pos, align } of nodes) if (align) setSetting(tr, node, pos, ALIGN_FIELD, align);
          return tr.docChanged ? tr : null;
        },
        props: {
          decorations(state) {
            const marks = [];
            const mark = (node, pos, name) =>
              marks.push(Decoration.node(pos, pos + node.nodeSize, { class: name }));
            state.doc.forEach((node, pos) => {
              if (isText(node) && alignOf(node) === 'center') mark(node, pos, 'is-centered');
            });
            if (key.getState(state)) {
              for (const { node, pos } of alignTargets(state)) mark(node, pos, 'is-align-target');
            }
            return DecorationSet.create(state.doc, marks);
          },
        },
      }),
    ];
  },
});

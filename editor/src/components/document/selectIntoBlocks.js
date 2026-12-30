// editor/src/components/document/selectIntoBlocks.js

import { Plugin, PluginKey, Selection, TextSelection } from '@tiptap/pm/state';

/**
 * Makes a selection that is dragged from text into a block include the block.
 * The browser would end it at the last text before it.
 * @param {string} blockName - Name of the blocks' node type
 */
export function selectIntoBlocks(blockName) {
  return new Plugin({
    key: new PluginKey('selectIntoBlocks'),
    view(view) {
      const blockAt = (target) => {
        let found = null;
        view.state.doc.forEach((node, pos) => {
          if (node.type.name === blockName && view.nodeDOM(pos)?.contains(target)) {
            found = { from: pos, to: pos + node.nodeSize };
          }
        });
        return found;
      };
      let fromText = false;

      function onMouseDown({ target, button }) {
        fromText = button === 0 && view.dom.contains(target) && !blockAt(target);
      }

      function onMouseUp({ target }) {
        if (!fromText || !view.dom.contains(target)) return;
        fromText = false;
        const block = blockAt(target);
        if (!block) return;
        // After ProseMirror has read what the browser selected.
        setTimeout(() => {
          if (view.isDestroyed) return;
          const { doc, selection, tr } = view.state;
          if (!(selection instanceof TextSelection)) return;
          const isBelow = block.from >= selection.anchor;
          const head = isBelow
            ? Selection.near(doc.resolve(block.to), 1).from
            : Selection.near(doc.resolve(block.from), -1).to;
          view.dispatch(tr.setSelection(TextSelection.create(doc, selection.anchor, head)));
        });
      }

      // On the document, because blocks keep the mouse to themselves.
      document.addEventListener('mousedown', onMouseDown, true);
      document.addEventListener('mouseup', onMouseUp, true);
      return {
        destroy() {
          document.removeEventListener('mousedown', onMouseDown, true);
          document.removeEventListener('mouseup', onMouseUp, true);
        },
      };
    },
  });
}

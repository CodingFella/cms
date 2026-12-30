// editor/src/components/fields/richTextLinks.js
//
// Which link or text the popup for links is open for (LinkPopup.jsx). The editor
// holds it, so that it moves along with edits and can be marked in the text.

import { Extension, getMarkRange } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

const DRAG_DISTANCE = 4; // pixels

const popupKey = new PluginKey('linkPopup');

/**
 * @typedef {Object} LinkPopup
 * @property {'card'|'form'} mode - Shows where a link leads, or asks for it
 * @property {number} from
 * @property {number} to
 * @property {string|null} href - Null for text that isn't a link yet
 */

/** @returns {LinkPopup|null} */
export const getLinkPopup = (state) => popupKey.getState(state) ?? null;

const setPopup = (editor, popup) =>
  editor.view.dispatch(editor.state.tr.setMeta(popupKey, { popup }));

export function closeLinkPopup(editor) {
  if (!editor.isDestroyed && getLinkPopup(editor.state)) setPopup(editor, null);
}

/** The whole link at a position: { from, to, href }, or null. */
function linkAt(state, pos) {
  const type = state.schema.marks.link;
  const $pos = state.doc.resolve(pos);
  const mark = [$pos.nodeAfter, $pos.nodeBefore]
    .map((node) => node && type.isInSet(node.marks))
    .find(Boolean);
  const range = mark && getMarkRange($pos, type, mark.attrs);
  return range ? { from: range.from, to: range.to, href: mark.attrs.href } : null;
}

/** Whether there is something to link: selected text, or a link at the cursor. */
export const canLink = (editor) =>
  editor.isActive('link') ||
  (!editor.state.selection.empty && !editor.state.selection.node?.isAtom); // not a block

/** Ask where the selected text, or the link at the cursor, should lead. */
export function openLinkForm(editor) {
  if (!canLink(editor)) return;
  const { state } = editor;
  const { from, to } = state.selection;
  const link = editor.isActive('link') ? linkAt(state, from) : null;
  setPopup(editor, { mode: 'form', ...(link || { from, to, href: null }) });
}

/** From showing a link to editing it. */
export const editLink = (editor) =>
  setPopup(editor, { ...getLinkPopup(editor.state), mode: 'form' });

/** Make the popup's text a link. What is typed after it isn't part of the link. */
export function applyLink(editor, href) {
  const { from, to } = getLinkPopup(editor.state);
  closeLinkPopup(editor);
  editor
    .chain()
    .focus()
    .setTextSelection({ from, to })
    .setLink({ href })
    .setTextSelection(to)
    .command(({ tr, state }) => {
      tr.removeStoredMark(state.schema.marks.link);
      return true;
    })
    .run();
}

export function removeLink(editor) {
  const { from, to } = getLinkPopup(editor.state);
  closeLinkPopup(editor);
  editor.chain().focus().setTextSelection({ from, to }).unsetLink().setTextSelection(to).run();
}

/** Close the popup and go back to the text. */
export function leaveLinkPopup(editor) {
  closeLinkPopup(editor);
  editor.view.focus();
}

export const LinkPopupState = Extension.create({
  name: 'linkPopup',

  addKeyboardShortcuts() {
    return {
      'Mod-k': () => {
        openLinkForm(this.editor);
        return true; // the browser has a use for it too
      },
    };
  },

  addProseMirrorPlugins() {
    let pressed = { left: 0, top: 0 }; // where the mouse went down
    return [
      new Plugin({
        key: popupKey,
        state: {
          init: () => null,
          apply(tr, popup) {
            const meta = tr.getMeta(popupKey);
            if (meta) return meta.popup;
            if (!popup) return null;
            if (popup.mode === 'card') {
              // Typing or going elsewhere is no longer about this link.
              const { from, to } = tr.selection;
              return tr.docChanged || from < popup.from || to > popup.to ? null : popup;
            }
            if (!tr.docChanged) return popup;
            const from = tr.mapping.map(popup.from, 1);
            const to = tr.mapping.map(popup.to, -1);
            return from < to ? { ...popup, from, to } : null;
          },
        },
        props: {
          decorations(state) {
            const popup = getLinkPopup(state);
            return (
              popup &&
              DecorationSet.create(state.doc, [
                Decoration.inline(popup.from, popup.to, { class: 'link-popup-target' }),
              ])
            );
          },
          handleDOMEvents: {
            mousedown(view, { clientX: left, clientY: top }) {
              pressed = { left, top };
              return false;
            },
            click(view, event) {
              const link = event.target.closest?.('a[href]');
              // Not one in the field of a block, which has its own editor.
              if (!link || link.closest('.ProseMirror') !== view.dom) return false;
              event.preventDefault();
              // The browser's selection can't tell a click from a drag: it is
              // still the old one after a click on selected text.
              const { clientX: left, clientY: top, detail } = event;
              const dragged = Math.hypot(left - pressed.left, top - pressed.top) > DRAG_DISTANCE;
              if (dragged || detail > 1 || event.shiftKey || event.metaKey || event.ctrlKey) {
                return false; // selecting something
              }
              const range = linkAt(view.state, view.posAtDOM(link, 0));
              if (!range) return false;
              // The editor hasn't read the new cursor yet, and marking the link
              // would put the old one back.
              const pos = view.posAtCoords({ left, top })?.pos ?? range.from;
              const cursor = Math.max(range.from, Math.min(pos, range.to));
              view.dispatch(
                view.state.tr
                  .setSelection(TextSelection.create(view.state.doc, cursor))
                  .setMeta(popupKey, { popup: { mode: 'card', ...range } }),
              );
              return false;
            },
          },
        },
      }),
    ];
  },
});

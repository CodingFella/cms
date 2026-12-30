// editor/src/components/fields/richTextLists.js
//
// List-style logic for RichTextField, in its own module so the component file
// keeps a single component export (React Fast Refresh) and the pure pieces
// are unit-testable.

import { Extension, commands as coreCommands, findParentNode } from '@tiptap/core';
import { BulletList } from '@tiptap/extension-list';
import { NodeSelection, Selection } from '@tiptap/pm/state';

// Marker order for depth-based defaults.
const MARKER_CYCLE = ['disc', 'circle', 'square'];
// The picker's explicit values. `none` is never a default.
const MARKERS = [...MARKER_CYCLE, 'none'];

// BulletList with a switchable marker. `null` means "auto": the depth-cycled
// default below, serialized as an attribute-free <ul>. An explicit marker
// travels as a class (list-disc / list-circle / list-square / list-none), which must stay
// on the sanitizer's allowlist (server/src/sanitize.js).
export const MarkerBulletList = BulletList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      marker: {
        default: null,
        parseHTML: (el) =>
          MARKERS.find((m) => el.classList.contains(`list-${m}`)) || null,
        renderHTML: (attrs) => (attrs.marker ? { class: `list-${attrs.marker}` } : {}),
      },
    };
  },
});

export const LISTS = ['bulletList', 'orderedList'];

export const isList = (node) => LISTS.includes(node.type.name);

/**
 * Columns of a list. `null` means one; two or three travel as a class
 * (list-columns-2 / list-columns-3), which must stay on the sanitizer's allowlist.
 * Only a list that isn't inside of another one shows them, and only the page
 * document has a menu to set them, but every field keeps the ones it is given.
 */
export const ListColumnsAttribute = Extension.create({
  name: 'listColumns',

  addGlobalAttributes() {
    return [
      {
        types: LISTS,
        attributes: {
          columns: {
            default: null,
            parseHTML: (el) => [2, 3].find((n) => el.classList.contains(`list-columns-${n}`)) || null,
            renderHTML: ({ columns }) => (columns ? { class: `list-columns-${columns}` } : {}),
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      /** Sets the columns of the list at `pos`. */
      setListColumns:
        (pos, columns) =>
        ({ tr, dispatch }) => {
          const value = columns > 1 ? columns : null;
          const node = tr.doc.nodeAt(pos);
          if (!node || !isList(node) || node.attrs.columns === value) return false;
          if (dispatch) tr.setNodeAttribute(pos, 'columns', value);
          return true;
        },
    };
  },
});

/**
 * Tiptap's own command behind the list buttons, with two differences. A list that
 * becomes one of the other kind keeps what is set on it, such as its columns. And
 * a list that is selected as a whole changes as a whole, not only its first item.
 */
export const ListToggle = Extension.create({
  name: 'listToggle',

  addCommands() {
    return {
      toggleList:
        (typeName, ...options) =>
        (props) => {
          const { state, tr, dispatch } = props;
          const type = state.schema.nodes[typeName];
          const toggle = coreCommands.toggleList(typeName, ...options);
          const { selection } = tr;
          const isWhole = !!selection.node && isList(selection.node);
          const list = isWhole
            ? { node: selection.node, pos: selection.from }
            : findParentNode(isList)(selection);
          // Attributes that the other kind doesn't have, such as the marker, are left out.
          const switchType = () => tr.setNodeMarkup(list.pos, type, list.node.attrs);

          if (isWhole && list.node.type !== type) {
            if (dispatch) switchType().setSelection(NodeSelection.create(tr.doc, list.pos));
            return true;
          }
          if (isWhole) {
            // From its first text to its last, so that all of it is taken out of the list.
            const { from } = Selection.near(tr.doc.resolve(selection.from + 1), 1);
            const { to } = Selection.near(tr.doc.resolve(selection.to - 1), -1);
            return props.chain().setTextSelection({ from, to }).command(toggle).run();
          }
          const done = toggle(props);
          // Unless it joined the list before it, or only something inside of it changed.
          const switched = list && list.node.type !== type && tr.doc.nodeAt(list.pos)?.type === type;
          if (done && dispatch && switched) switchType();
          return done;
        },
    };
  },
});

/**
 * Restyle the list that is selected as a whole, or else the innermost one of that
 * type around the cursor. This must target ONE node: updateAttributes would also
 * restyle every list of the type that the cursor's list is inside of.
 * @param {'bulletList'|'orderedList'} typeName
 */
export function setListAttributes(editor, typeName, attrs) {
  const { selection } = editor.state;
  const found =
    selection.node?.type.name === typeName
      ? { node: selection.node, pos: selection.from }
      : findParentNode((n) => n.type.name === typeName)(selection);
  if (!found) return;
  // Re-picking the current style must not dispatch: the doc wouldn't change, but
  // the transaction would still fire onUpdate and mark the entry dirty.
  const changes = Object.entries(attrs).filter(([name, value]) => found.node.attrs[name] !== value);
  if (!changes.length) return;
  editor
    .chain()
    // A long list that is selected as a whole would make the page jump.
    .focus(null, { scrollIntoView: false })
    .command(({ tr }) => {
      // Unlike setNodeMarkup, this keeps the list selected.
      for (const [name, value] of changes) tr.setNodeAttribute(found.pos, name, value);
      return true;
    })
    .run();
}

/**
 * The marker a bullet list shows when no explicit one is set: defaults cycle
 * with list nesting depth, Docs-style (disc, then circle, then square,
 * wrapping back to disc). Any list ancestor advances the cycle - ol too -
 * matching how the UA stylesheet counts nesting.
 *
 * Must mirror the depth CSS in index.css and assets/css/components.css; that CSS
 * stops cycling past six list ancestors (deeper stays square), hence the
 * clamp.
 *
 * @param {import('@tiptap/pm/state').Selection} selection
 * @returns {string|null} marker name, or null when not inside a bullet list
 */
export function defaultBulletMarker(selection) {
  const { $from } = selection;

  // A list that is selected as a whole is one level below the selection.
  let bulletDepth = selection.node?.type.name === 'bulletList' ? $from.depth + 1 : -1;
  for (let d = $from.depth; d >= 0 && bulletDepth === -1; d--) {
    if ($from.node(d).type.name === 'bulletList') {
      bulletDepth = d;
    }
  }
  if (bulletDepth === -1) return null;

  let listsAbove = 0;
  for (let d = 0; d < bulletDepth; d++) {
    const name = $from.node(d).type.name;
    if (name === 'bulletList' || name === 'orderedList') listsAbove++;
  }
  return MARKER_CYCLE[Math.min(listsAbove, 5) % MARKER_CYCLE.length];
}

// editor/src/hooks/useBlockDocument.js

import { useRef, useState } from 'react';
import { closeHistory } from '@tiptap/pm/history';
import { ReactNodeViewRenderer, useEditor } from '@tiptap/react';
import { useSlashMenu } from '@/hooks/useSlashMenu';
import { buildExtensions } from '@/components/fields/richTextExtensions';
import EmbeddedBlock from '@/components/document/EmbeddedBlock';
import FullWidthLineView from '@/components/document/FullWidthLineView';
import { fullWidthAction, toggleFullWidth } from '@/components/document/fullWidthLine';
import { useShownErrors } from '@/hooks/useShownErrors';
import { showMovedRow } from '@/utils/movedRow';
import { convertTables } from '@/utils/tables';
import {
  canMoveNode,
  documentExtensions,
  embedPosition,
  insertEmbed,
  moveNode,
  newKey,
  readSections,
  removeNode,
} from '@/components/document/documentModel';

/** The block type that a pasted table becomes: { name, field }, or undefined. */
function tableTypeOf(allowedTypes, byName) {
  for (const name of allowedTypes) {
    const field = Object.entries(byName[name]?.schema.fields || {}).find(([, { type }]) => type === 'table');
    if (field) return { name, field: field[0] };
  }
  return undefined;
}

/** What to say about a pasted table (see convertTables). */
const PASTED = {
  lists: 'Pasted as lists with columns',
  text: 'Pasted as text, without the table',
  table: 'Links in the table were left out',
};

/**
 * Text and blocks edited as one rich text document: what a page's body
 * (usePageDocument) and a content field (useContentDocument) have in common.
 * How it is stored is up to them.
 *
 * The document is built once, from `build`, and is the source of truth from then on.
 *
 * @param {Object}   opts
 * @param {Function} opts.build        - (extensions) => the document's initial JSON
 * @param {string[]} opts.keys         - Keys of the blocks in it
 * @param {Object}   [opts.startDrafts] - Fields by key, of blocks that start as unsaved
 * @param {Function} opts.describe     - (key, type, draft, doc, drafts) => { entry, schema, fields,
 *   errors } of a block. `draft`: its unsaved fields, if any; `doc`: the current document;
 *   `drafts`: the unsaved fields of all blocks, by key
 * @param {Function} [opts.newFields]  - (type, fields) => the fields that a new block starts with
 * @param {string[]} [opts.allowedTags] - Of the text
 * @param {string[]} [opts.textStyles]
 * @param {string[]} [opts.allowedTypes] - Of the blocks
 * @param {Object}   opts.byName       - Content types by name
 * @param {Object[]} [opts.backgrounds] - Colors that can go behind blocks
 * @param {Function} [opts.hasOwnBackground] - (node) => boolean
 * @param {Function} [opts.isBanner]   - (node) => boolean; adds the full width line
 * @param {boolean}  [opts.hasSidebar] - Whether there is a column beside this, which that
 *   line ends; undefined while that isn't known
 * @param {boolean}  opts.editable
 * @param {boolean}  [opts.autoFocus]  - Put the cursor in it when it opens
 * @param {Object}   opts.attributes   - Of the element that is edited
 * @param {Object}   [opts.handleDOMEvents] - As ProseMirror takes them
 * @param {Function} [opts.onCreate]   - As Tiptap takes it
 * @param {Function} [opts.onEdit]     - Called on every edit
 * @param {Object}   [opts.context]    - More for the blocks, see PageDocumentContext
 */
export function useBlockDocument({
  build,
  keys,
  startDrafts = {},
  describe,
  newFields,
  allowedTags,
  textStyles,
  allowedTypes = [],
  byName,
  backgrounds = [],
  hasOwnBackground,
  isBanner,
  hasSidebar,
  editable,
  autoFocus = false,
  attributes,
  handleDOMEvents,
  onCreate,
  onEdit,
  context,
}) {
  const { slash, updateSlash, slashRender } = useSlashMenu();

  const [drafts, setDrafts] = useState(startDrafts); // key -> unsaved fields of a block
  const [collapsed, setCollapsedKeys] = useState({}); // key -> true
  const { shown, enter, eventsFor, showAll } = useShownErrors();
  // Held here because moving a block may give its card a new node view.
  const [openMenu, setOpenMenuKey] = useState(null); // key
  // Offers to undo a removal, { removed: name }, or to keep a pasted table, { became, html }
  const [notice, setNotice] = useState(null);

  const versionRef = useRef(0);
  const [version, setVersion] = useState(0);
  function touch() {
    versionRef.current += 1;
    setVersion(versionRef.current);
    setNotice(null); // undo would now take back this edit instead
    onEdit?.();
  }

  // Blocks that belong to this document (see documentExtensions).
  const [knownKeys] = useState(() => new Set(keys));

  function addEmbed(editor, type, options) {
    const key = newKey();
    knownKeys.add(key);
    enter(key);
    if (newFields) setDrafts((prev) => ({ ...prev, [key]: newFields(type, {}) }));
    insertEmbed(editor, { key, type }, options);
  }

  // Pasted tables. A new block stands for each one that has values to compare.
  const tableType = tableTypeOf(allowedTypes, byName);
  const pasteRef = useRef(null); // the paste that is under way: { html, became, lostLinks }
  const keepTablesRef = useRef(false);

  function addTable(table, title) {
    const key = newKey();
    knownKeys.add(key);
    const fields = { ...(title && { title }), [tableType.field]: table };
    setDrafts((prev) => ({
      ...prev,
      [key]: newFields ? newFields(tableType.name, fields) : fields,
    }));
    return `<div data-embed="${key}" data-type="${tableType.name}"></div>`;
  }

  function transformPastedHTML(html) {
    const result = convertTables(html, {
      addTable: tableType && addTable,
      keepTables: keepTablesRef.current,
    });
    pasteRef.current = { ...result, html };
    return result.html;
  }

  /** The paste becomes one step for undo, so that it can be done again as a table. */
  function handlePaste(view) {
    const { became, lostLinks, html } = pasteRef.current || {};
    pasteRef.current = null;
    if (!became) return false;
    view.dispatch(closeHistory(view.state.tr));
    // After the edit, which clears it
    if (became !== 'table' || lostLinks) setTimeout(() => setNotice({ became, html }));
    return false;
  }

  function pasteAsTable(html) {
    editor.commands.undo();
    keepTablesRef.current = true;
    editor.view.pasteHTML(html);
    keepTablesRef.current = false;
    editor.view.focus();
  }

  function describeNotice({ removed, became }) {
    if (removed) return { text: `${removed} removed`, action: 'Undo' };
    const canKeep = became !== 'table' && tableType;
    return { text: PASTED[became], ...(canKeep && { action: 'Make it a table' }) };
  }

  function onMessageAction() {
    if (notice.removed) editor.commands.undo();
    else pasteAsTable(notice.html);
  }

  // Extensions and content are fixed at mount, as useEditor expects.
  const [setup] = useState(() => {
    const extensions = [
      ...buildExtensions(allowedTags, slashRender, {
        textStyles,
        placeholder: 'Press / to insert blocks',
        starterKit: {
          document: false,
          dropcursor: { width: 2, color: 'var(--color-sky)', class: 'drop-cursor' },
        },
        slashItems: allowedTypes
          .filter((name) => byName[name])
          .map((name) => ({
            key: name,
            title: byName[name].schema.label || name,
            keywords: `block ${name}`,
            command: (editor, range) => {
              editor.commands.deleteRange(range);
              addEmbed(editor, name);
            },
          })),
      }),
      ...documentExtensions({
        nodeView: ReactNodeViewRenderer(EmbeddedBlock),
        isKnown: (key) => knownKeys.has(key),
        backgrounds,
        hasOwnBackground,
        line: isBanner && { nodeView: ReactNodeViewRenderer(FullWidthLineView), isBanner },
      }),
    ];
    return { extensions, content: build(extensions) };
  });

  const editor = useEditor({
    extensions: setup.extensions,
    content: setup.content,
    editable,
    autofocus: autoFocus,
    editorProps: {
      attributes,
      handleDOMEvents,
      transformPastedHTML,
      handlePaste,
      // The dropped block is selected afterwards.
      handleDrop: (view, event, slice, moved) => {
        if (moved) requestAnimationFrame(() => showMovedRow(cardAt(view.state.selection.from)));
        return false;
      },
    },
    onCreate,
    onUpdate: touch,
    onBlur: () => updateSlash(null),
  });

  function getEmbed(key, type) {
    const { errors, ...block } = describe(key, type, drafts[key], editor.state.doc, drafts);
    return { ...block, errors: shown(key, errors) };
  }

  const readEmbeds = () =>
    readSections(editor.state.doc)
      .filter(({ kind }) => kind === 'embed')
      .map(({ key, type }) => getEmbed(key, type));

  function changeEmbed(key, fields) {
    setDrafts((prev) => ({ ...prev, [key]: fields }));
    touch();
  }

  function setOpenMenu(key, open) {
    if (open) editor.commands.setNodeSelection(embedPosition(editor.state.doc, key));
    setOpenMenuKey((prev) => (open ? key : prev === key ? null : prev));
  }

  /** The card of the block at a position in the document, if there is one. */
  function cardAt(pos) {
    if (editor.isDestroyed) return null;
    return editor.view.nodeDOM(pos)?.querySelector?.('[data-row]');
  }

  function moveBlock(key, direction) {
    const item = openMenu === key ? `[data-move="${direction}"]` : '.row-handle-dots';
    moveNode(editor, embedPosition(editor.state.doc, key), direction);
    // The card may be drawn anew, so give the focus back to the same item.
    requestAnimationFrame(() => {
      const card = cardAt(embedPosition(editor.state.doc, key));
      card?.querySelector(item)?.focus({ preventScroll: true });
      showMovedRow(card);
    });
  }

  /** Remove the block or text at a position in the document. */
  function removeRow(pos, name, byTouch) {
    setOpenMenuKey(null);
    removeNode(editor, pos);
    setNotice({ removed: name }); // after the edit, which clears it
    // For Cmd+Z. By touch it would only open the on-screen keyboard.
    if (!byTouch) editor.view.focus();
  }

  return {
    editor,
    drafts,
    setDrafts,
    version, // goes up with every edit
    versionRef,
    slash,
    updateSlash,
    showAllErrors: showAll,
    errorCount: editor
      ? readEmbeds().reduce((n, { errors }) => n + Object.keys(errors).length, 0)
      : 0,
    removeRow,
    message: notice && describeNotice(notice),
    onMessageAction,
    dismissMessage: () => setNotice(null),
    addBlockAtEnd: (type) => addEmbed(editor, type, { atEnd: true }),
    context: {
      ...context,
      byName,
      isDragging: () => !!editor.view.dragging,
      getEmbed,
      changeEmbed,
      eventsFor,
      collapsed,
      setCollapsed: (key, value) => setCollapsedKeys((prev) => ({ ...prev, [key]: value })),
      editable,
      openMenu,
      setOpenMenu,
      canMoveBlock: (key, direction) =>
        canMoveNode(editor, embedPosition(editor.state.doc, key), direction),
      moveBlock,
      removeBlock: (key, name, byTouch) =>
        removeRow(embedPosition(editor.state.doc, key), name, byTouch),
      hasSidebar,
      fullWidthOf: (pos) => {
        const action = fullWidthAction(editor, pos);
        return action === 'start' && !hasSidebar ? null : action;
      },
      toggleFullWidth: (pos) => {
        setOpenMenuKey(null);
        toggleFullWidth(editor, pos);
        editor.view.focus();
      },
      backgrounds,
      setBlockBackground: (key, value) => {
        setOpenMenuKey(null);
        const pos = embedPosition(editor.state.doc, key);
        editor.chain().setNodeSelection(pos).setBackground(value).run();
      },
    },
  };
}

// editor/src/hooks/usePageDocument.js

import { useEffect, useRef, useState } from 'react';
import { closeHistory } from '@tiptap/pm/history';
import { ReactNodeViewRenderer, useEditor } from '@tiptap/react';
import { useApi } from '@/hooks/useApi';
import { useSlashMenu } from '@/hooks/useSlashMenu';
import { buildExtensions } from '@/components/fields/richTextExtensions';
import EmbeddedBlock from '@/components/document/EmbeddedBlock';
import { useShownErrors } from '@/hooks/useShownErrors';
import { showMovedRow } from '@/utils/movedRow';
import { convertTables } from '@/utils/tables';
import { findErrors, isDraft } from '@/utils/validate';
import {
  assignSectionKeys,
  documentExtensions,
  embedPosition,
  insertEmbed,
  moveNode,
  moveTarget,
  newKey,
  readSections,
  removeNode,
  textFieldOf,
  toDocument,
} from '@/components/document/documentModel';
import { ALIGN_FIELD } from '@/components/document/sectionAlign';
import { BACKGROUND, NO_BACKGROUND } from '@/components/document/blockBackground';

/** What is stored of a text section, to compare it with what was saved. */
const textState = ({ html, align }) => JSON.stringify([html, align]);

/** The block type that a pasted table becomes: { name, field }, or undefined. */
function tableTypeOf(allowedTypes = [], byName) {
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

/** Entries of the resolved blocks, keyed by id. */
function entriesOf(blocks) {
  return Object.fromEntries(blocks.filter((b) => b.entry).map((b) => [b.id, b.entry]));
}

/**
 * Edit a page's body or sidebar as one document and save it back as block entries.
 *
 * The document is built once from `blocks` and is the source of truth from then
 * on, so mount this with a `key` of the page and field. Nothing is written until save():
 * changed and new sections are saved as entries, then the page's list of
 * blocks. A section removed from the document only leaves that list. Its entry
 * is kept, because the live page still shows it until the page is approved.
 *
 * @param {Object}   opts
 * @param {Object}   opts.page
 * @param {string}   opts.field        - The composition to edit: 'body' or 'sidebar'
 * @param {Array}    opts.blocks       - Fully resolved [{ id, span, background, entry }]
 * @param {Object}   opts.byId         - Content types by id
 * @param {Object}   opts.byName       - Content types by name
 * @param {Object[]} [opts.backgrounds] - Colors that can go behind blocks
 * @param {boolean}  opts.editable
 * @param {boolean}  [opts.autoFocus]  - Put the cursor in it when it opens
 * @param {Function} opts.onEdit       - Called on every edit, saved or not
 * @param {Function} opts.onBlockSaved - (id, entry) => void
 * @param {Function} opts.onPageSaved  - (page) => void
 */
export function usePageDocument({
  page,
  field,
  blocks,
  byId,
  byName,
  backgrounds: siteBackgrounds = [],
  editable,
  autoFocus = false,
  onEdit,
  onBlockSaved,
  onPageSaved,
}) {
  const api = useApi();
  const { slash, updateSlash, slashRender } = useSlashMenu();

  const fieldSchema = byId[page.content_type_id]?.schema.fields[field];
  const textType = byName[fieldSchema?.textType];
  const textField = textFieldOf(textType);
  const canAlign = !!textType?.schema.fields[ALIGN_FIELD];
  const backgrounds = fieldSchema?.backgrounds ? siteBackgrounds : [];
  const { allowedTags, textStyles } = textType?.schema.fields[textField] || {};

  // Entry id -> entry. Held here, not read from `blocks`, so that undoing the
  // removal of a block still finds it.
  const [entries, setEntries] = useState(() => entriesOf(blocks));

  const [ids, setIds] = useState({}); // key -> entry id, for content created here
  const [drafts, setDrafts] = useState({}); // key -> unsaved fields of an embed
  const [collapsed, setCollapsedKeys] = useState({}); // key -> true
  const { shown, enter, eventsFor, showAll } = useShownErrors();
  // Held here because moving a block may give its card a new node view.
  const [openMenu, setOpenMenuKey] = useState(null); // key
  // Offers to undo a removal, { removed: name }, or to keep a pasted table, { became, html }
  const [notice, setNotice] = useState(null);

  // Dirty when the document has moved on from the last saved version.
  const versionRef = useRef(0);
  const [version, setVersion] = useState(0);
  const [savedVersion, setSavedVersion] = useState(0);
  function touch() {
    versionRef.current += 1;
    setVersion(versionRef.current);
    setNotice(null); // undo would now take back this edit instead
    onEdit?.();
  }

  // Embeds that belong to this page (see documentExtensions).
  const [knownKeys] = useState(() => new Set(blocks.map((b) => b.id)));

  function addEmbed(editor, type, options) {
    const key = newKey();
    knownKeys.add(key);
    enter(key);
    insertEmbed(editor, { key, type }, options);
  }

  // Pasted tables. A new block stands for each one that has values to compare.
  const tableType = tableTypeOf(fieldSchema?.allowedTypes, byName);
  const pasteRef = useRef(null); // the paste that is under way: { html, became, lostLinks }
  const keepTablesRef = useRef(false);

  function addTable(table, title) {
    const key = newKey();
    knownKeys.add(key);
    const fields = { ...(title && { title }), [tableType.field]: table };
    setDrafts((prev) => ({ ...prev, [key]: fields }));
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

  function describe({ removed, became }) {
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
        slashItems: (fieldSchema?.allowedTypes || [])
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
        hasOwnBackground: ({ attrs: { key, type } }) => {
          const entry = blocks.find((b) => b.id === key)?.entry;
          return !!(entry ? byId[entry.content_type_id] : byName[type])?.schema.ownBackground;
        },
      }),
    ];
    return { extensions, content: toDocument(blocks, textType, extensions) };
  });

  // Text section key -> its HTML and alignment as last saved. Read from the document, not the
  // entries, so Tiptap's normalizing alone never counts as an edit.
  const savedTextRef = useRef(null);

  const editor = useEditor({
    extensions: setup.extensions,
    content: setup.content,
    editable,
    autofocus: autoFocus,
    editorProps: {
      attributes: {
        class: 'richtext-body page-document focus:outline-none',
        'aria-label': field === 'sidebar' ? 'Sidebar content' : 'Page content',
      },
      transformPastedHTML,
      handlePaste,
      // The dropped block is selected afterwards.
      handleDrop: (view, event, slice, moved) => {
        if (moved) requestAnimationFrame(() => showMovedRow(cardAt(view.state.selection.from)));
        return false;
      },
    },
    onCreate: ({ editor }) => {
      savedTextRef.current = new Map(
        readSections(editor.state.doc).map((s) => [s.key, textState(s)]),
      );
    },
    onUpdate: touch,
    onBlur: () => updateSlash(null),
  });

  function getEmbed(key, type) {
    const entry = entries[ids[key] ?? key];
    const { schema } = (entry ? byId[entry.content_type_id] : byName[type]) || {};
    const fields = drafts[key] || entry?.fields || {};
    // What is live already doesn't have to meet rules that came later.
    const matters = !!drafts[key] || (entry ? isDraft(entry) : !!type);
    return {
      // A block added here has no entry until it is saved.
      entry: entry || (type ? { id: key, fields: {} } : null),
      schema,
      fields,
      errors: shown(key, matters ? findErrors(schema, fields, !entry) : {}),
    };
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

  // The page as last saved, for merging `field` into; a rename may have saved it
  // since save() started.
  const pageRef = useRef(page);
  useEffect(() => {
    pageRef.current = page;
  });

  /** A section's entry id (null: no entry yet) and its unsaved fields, if any. */
  function pendingChange(section) {
    const { key } = section;
    const id = ids[key] ?? (key?.startsWith('new-') ? null : key);
    let fields = null; // null: nothing to save
    if (section.kind === 'text') {
      if (!id || savedTextRef.current.get(key) !== textState(section)) {
        const saved = entries[id]?.fields;
        fields = { ...saved, [textField]: section.html };
        // Left is the default, so it is only stored over something else.
        if (canAlign && section.align !== (saved?.[ALIGN_FIELD] || 'left')) {
          fields[ALIGN_FIELD] = section.align;
        }
      }
    } else if (drafts[key] || !id) {
      fields = drafts[key] || {};
    }
    return { id, type: section.kind === 'text' ? textType.name : section.type, fields };
  }

  /** The row that holds a block, its current one or a new full-width one, with its color. */
  function rowFor(blockId, currentRows, background) {
    const row = {
      ...(currentRows.find((r) => r.row?.some((cell) => cell.blockId === blockId)) || {
        row: [{ blockId, span: 12 }],
      }),
    };
    delete row[BACKGROUND];
    return background === NO_BACKGROUND ? row : { ...row, [BACKGROUND]: background };
  }

  /** The page as it stands, for the preview: rows, and unsaved blocks by id. */
  function readDraft() {
    const currentRows = page.fields?.[field] || [];
    const rows = [];
    const unsaved = {};
    readSections(editor.state.doc).forEach((section, i) => {
      const { id, type, fields } = pendingChange(section);
      const blockId = id ?? section.key ?? `new-text-${i}`;
      if (fields) unsaved[blockId] = { type, fields };
      rows.push(rowFor(blockId, currentRows, section.background));
    });
    return { [field]: rows, drafts: unsaved };
  }

  async function runSave() {
    const savingVersion = versionRef.current;
    assignSectionKeys(editor);

    const failures = {};
    const rows = [];
    const currentRows = pageRef.current.fields?.[field] || [];

    for (const section of readSections(editor.state.doc)) {
      const { key } = section;
      const { id, type, fields } = pendingChange(section);
      const isText = section.kind === 'text';
      const draft = drafts[key];

      let savedId = id;
      if (fields) {
        try {
          const { data } = id
            ? await api(`/editor/entries/block/${id}`, { method: 'PUT', body: { fields } })
            : await api(`/editor/entries/${type}`, {
                method: 'POST',
                body: { fields, parentId: page.id },
              });
          savedId = data.id;
          if (!id) setIds((prev) => ({ ...prev, [key]: data.id }));
          setEntries((prev) => ({ ...prev, [data.id]: data }));
          onBlockSaved(data.id, data);
          if (isText) savedTextRef.current.set(key, textState(section));
          // Keep a draft that was edited further while this was saving.
          else setDrafts((prev) => (prev[key] === draft ? { ...prev, [key]: undefined } : prev));
        } catch (err) {
          failures[key] = err;
        }
      }
      if (!savedId) continue;
      rows.push(rowFor(savedId, currentRows, section.background));
    }

    const failed = Object.values(failures);
    // Don't save a list that is missing a block whose creation failed.
    const complete = Object.keys(failures).every((key) => ids[key] || !key.startsWith('new-'));

    if (complete && JSON.stringify(rows) !== JSON.stringify(currentRows)) {
      const { data } = await api(`/editor/entries/page/${page.id}`, {
        method: 'PUT',
        body: { fields: { ...pageRef.current.fields, [field]: rows } },
      });
      onPageSaved(data);
    }

    if (failed.length) throw failed[0];
    setSavedVersion(savingVersion);
  }

  // One save at a time; asking again meanwhile waits for the running one.
  const savingRef = useRef(null);
  function save() {
    savingRef.current ??= runSave().finally(() => {
      savingRef.current = null;
    });
    return savingRef.current;
  }

  return {
    editor,
    allowedTags,
    textStyles,
    canAlign,
    slash,
    updateSlash,
    dirty: version !== savedVersion,
    save,
    readDraft,
    showAllErrors: showAll,
    errorCount: editor
      ? readEmbeds().reduce((n, { errors }) => n + Object.keys(errors).length, 0)
      : 0,
    removeRow,
    message: notice && describe(notice),
    onMessageAction,
    dismissMessage: () => setNotice(null),
    addBlockAtEnd: (type) => addEmbed(editor, type, { atEnd: true }),
    context: {
      pageId: page.id,
      getEmbed,
      changeEmbed,
      eventsFor,
      collapsed,
      setCollapsed: (key, value) => setCollapsedKeys((prev) => ({ ...prev, [key]: value })),
      editable,
      openMenu,
      setOpenMenu,
      canMoveBlock: (key, direction) => {
        const { doc } = editor.state;
        return moveTarget(doc, embedPosition(doc, key), direction) !== null;
      },
      moveBlock,
      removeBlock: (key, name, byTouch) =>
        removeRow(embedPosition(editor.state.doc, key), name, byTouch),
      backgrounds,
      setBlockBackground: (key, value) => {
        setOpenMenuKey(null);
        const pos = embedPosition(editor.state.doc, key);
        editor.chain().setNodeSelection(pos).setBackground(value).run();
      },
    },
  };
}

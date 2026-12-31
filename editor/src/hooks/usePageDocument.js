// editor/src/hooks/usePageDocument.js

import { useEffect, useRef, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { useBlockDocument } from '@/hooks/useBlockDocument';
import { findErrors, isDraft } from '@/utils/validate';
import {
  assignSectionKeys,
  readSections,
  textFieldOf,
  toDocument,
} from '@/components/document/documentModel';
import { ALIGN_FIELD } from '@/components/document/sectionAlign';
import { BACKGROUND, NO_BACKGROUND } from '@/components/document/blockBackground';

/** What is stored of a text section, to compare it with what was saved. */
const textState = ({ html, align }) => JSON.stringify([html, align]);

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
 * @param {Array}    opts.blocks       - Fully resolved [{ id, span, background, fullWidth, entry }]
 * @param {Object}   opts.byId         - Content types by id
 * @param {Object}   opts.byName       - Content types by name
 * @param {Object[]} [opts.backgrounds] - Colors that can go behind blocks
 * @param {boolean}  [opts.hasSidebar] - Whether the page has a column beside this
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
  hasSidebar,
  editable,
  autoFocus = false,
  onEdit,
  onBlockSaved,
  onPageSaved,
}) {
  const api = useApi();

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
  // Text section key -> its HTML and alignment as last saved. Read from the document, not the
  // entries, so Tiptap's normalizing alone never counts as an edit.
  const savedTextRef = useRef(null);

  /** A block's entry and fields, and what is wrong with them. */
  function describe(key, type, draft) {
    const entry = entries[ids[key] ?? key];
    const { schema } = (entry ? byId[entry.content_type_id] : byName[type]) || {};
    const fields = draft || entry?.fields || {};
    // What is live already doesn't have to meet rules that came later.
    const matters = !!draft || (entry ? isDraft(entry) : !!type);
    return {
      // A block added here has no entry until it is saved.
      entry: entry || (type ? { id: key, fields: {} } : null),
      schema,
      fields,
      errors: matters ? findErrors(schema, fields, byName, !entry) : {},
    };
  }

  /** The schema of an embed's type. */
  function schemaOf({ attrs: { key, type } }) {
    const entry = blocks.find((b) => b.id === key)?.entry;
    return (entry ? byId[entry.content_type_id] : byName[type])?.schema;
  }

  const { editor, drafts, setDrafts, version, versionRef, ...blockDocument } = useBlockDocument({
    build: (extensions) => toDocument(blocks, textType, extensions),
    keys: blocks.map((b) => b.id),
    describe,
    allowedTags,
    textStyles,
    allowedTypes: fieldSchema?.allowedTypes,
    byName,
    backgrounds,
    hasOwnBackground: (node) => !!schemaOf(node)?.ownBackground,
    isBanner: fieldSchema?.fullWidthLine && ((node) => schemaOf(node)?.placement === 'banner'),
    hasSidebar,
    editable,
    autoFocus,
    attributes: {
      class: 'richtext-body block-document page-document focus:outline-none',
      'aria-label': field === 'sidebar' ? 'Sidebar content' : 'Page content',
    },
    onCreate: ({ editor }) => {
      savedTextRef.current = new Map(
        readSections(editor.state.doc).map((s) => [s.key, textState(s)]),
      );
    },
    onEdit,
    context: { pageId: page.id },
  });
  // Dirty when the document has moved on from the last saved version.
  const [savedVersion, setSavedVersion] = useState(0);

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

  /** The row that holds a block, its current one or a new one, with what belongs to the page. */
  function rowFor(blockId, currentRows, { background, fullWidth }) {
    const row = {
      ...(currentRows.find((r) => r.row?.some((cell) => cell.blockId === blockId)) || {
        row: [{ blockId, span: 12 }],
      }),
    };
    delete row[BACKGROUND];
    delete row.fullWidth;
    return {
      ...row,
      ...(background !== NO_BACKGROUND && { [BACKGROUND]: background }),
      ...(fullWidth && { fullWidth }),
    };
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
      rows.push(rowFor(blockId, currentRows, section));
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
      rows.push(rowFor(savedId, currentRows, section));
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
    ...blockDocument,
    editor,
    allowedTags,
    textStyles,
    canAlign,
    dirty: version !== savedVersion,
    save,
    readDraft,
  };
}

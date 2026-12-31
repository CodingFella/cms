// editor/src/hooks/useContentDocument.js

import { useEffect, useRef, useState } from 'react';
import { useBlockDocument } from '@/hooks/useBlockDocument';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { contentToDocument, newKey, normalizeHtml, readSections } from '@/components/document/documentModel';
import { nestedErrors } from '@/utils/fieldErrors';
import { defaultsOf } from '@/utils/validate';
import { contentTags } from '../../../server/src/content.js';

/** A content field's value as a list; HTML by itself is text, as on the server. */
const partsOf = (value) => (Array.isArray(value) ? value : value ? [{ text: value }] : []);

/**
 * Edit a content field, text with blocks in between, as one document. Its blocks are no
 * entries: every edit passes the whole value to `onChange`.
 *
 * @param {Object}   opts
 * @param {Object}   opts.schema    - { allowedTags, textStyles, allowedTypes }
 * @param {number|null} opts.above  - Level of the heading above, see levelAbove. Mount this
 *   anew when it changes
 * @param {Array|string} opts.value
 * @param {Function} opts.onChange
 * @param {Object}   opts.itemErrors - Messages about its blocks ("2.image")
 * @param {Object}   opts.byName    - Content types by name
 * @param {string}   opts.labelId
 * @param {Function} opts.onReplaced - Called when `value` has become another one than was
 *   edited here, to mount this anew
 */
export function useContentDocument({
  schema,
  above,
  value,
  onChange,
  itemErrors,
  byName,
  labelId,
  onReplaced,
}) {
  const outer = usePageDocumentContext(); // the page that the block is on, if it is one
  const allowedTags = contentTags(schema, above);

  const [start] = useState(() => partsOf(value).map((part) => ({ ...part, key: newKey() })));
  const blocks = start.filter(({ type }) => type);

  // What is dragged on the page itself isn't for this field, so leave it to the page.
  const isForOuter = (view) => !view.dragging && !!outer?.isDragging();

  const { editor, drafts, version, ...blockDocument } = useBlockDocument({
    build: (extensions) => contentToDocument(start, extensions),
    keys: blocks.map(({ key }) => key),
    startDrafts: Object.fromEntries(blocks.map(({ key, fields }) => [key, fields])),
    describe(key, type, fields = {}, doc) {
      const index = readSections(doc).findIndex((section) => section.key === key);
      return {
        entry: { id: key, fields },
        schema: byName[type]?.schema,
        fields,
        errors: nestedErrors(itemErrors, index),
      };
    },
    newFields: (type, fields) => ({ ...defaultsOf(byName[type].schema), ...fields }),
    allowedTags,
    textStyles: schema.textStyles,
    allowedTypes: schema.allowedTypes,
    byName,
    editable: true,
    attributes: {
      class: 'richtext-body block-document min-h-24 focus:outline-none',
      'aria-labelledby': labelId,
    },
    handleDOMEvents: { drop: isForOuter, dragover: isForOuter, dragenter: isForOuter },
    context: { pageId: outer?.pageId, flat: true },
  });

  // As JSON, what came in or went out last.
  const knownRef = useRef(JSON.stringify(value));
  const read = () =>
    readSections(editor.state.doc).map(({ kind, key, type, html }) =>
      kind === 'text' ? { text: html } : { type, fields: drafts[key] || {} },
    );

  // The server may write the same text in another way, which is no reason to build the
  // document anew. This goes before the effect below, which may already be an edit ahead.
  useEffect(() => {
    const incoming = JSON.stringify(value);
    if (incoming === knownRef.current) return;
    knownRef.current = incoming;
    const same = partsOf(value).map((part) =>
      part.type ? part : { text: normalizeHtml(part.text, editor) },
    );
    if (JSON.stringify(same) !== JSON.stringify(read())) onReplaced();
    // Only another value matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const sentVersionRef = useRef(version);
  useEffect(() => {
    if (version === sentVersionRef.current) return;
    sentVersionRef.current = version;
    const next = read();
    knownRef.current = JSON.stringify(next);
    onChange(next);
  });

  return { ...blockDocument, editor, allowedTags };
}

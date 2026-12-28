// editor/src/components/document/PageDocument.jsx

import { useEffect, useImperativeHandle, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import { PageDocumentContext } from '@/contexts/PageDocumentContext';
import { usePageDocument } from '@/hooks/usePageDocument';
import RichTextToolbar from '@/components/fields/RichTextToolbar';
import SlashMenu from '@/components/fields/SlashMenu';
import AddButton from '@/components/AddButton';
import BlockPicker from '@/components/blocks/BlockPicker';

/**
 * PageDocument - the page body as one rich text editor, with content-type
 * blocks embedded in it. See usePageDocument for how it is stored.
 *
 * @param {Object}   ref           - Receives { save, readDraft }
 * @param {Function} onDirtyChange - (dirty) => void
 * Other props are those of usePageDocument.
 */
export default function PageDocument({ ref, onDirtyChange, ...props }) {
  const { page, byId, byName, editable } = props;
  const { editor, allowedTags, slash, updateSlash, dirty, save, readDraft, addBlockAtEnd, context } =
    usePageDocument(props);
  const [pickerOpen, setPickerOpen] = useState(false);

  useImperativeHandle(ref, () => ({ save, readDraft }));

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  if (!editor) return null;

  return (
    <PageDocumentContext value={context}>
      <div>
        {editable && (
          <RichTextToolbar
            editor={editor}
            allowedTags={allowedTags}
            className="sticky top-14 z-9 mb-5 rounded border border-line bg-white"
          />
        )}
        <EditorContent editor={editor} />
        <SlashMenu slash={slash} updateSlash={updateSlash} />
      </div>

      {editable && <AddButton onClick={() => setPickerOpen(true)}>Add Block</AddButton>}
      {pickerOpen && (
        <BlockPicker
          allowedTypes={byId[page.content_type_id]?.schema.fields.body.allowedTypes || []}
          byName={byName}
          onSelect={(type) => {
            setPickerOpen(false);
            addBlockAtEnd(type);
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </PageDocumentContext>
  );
}

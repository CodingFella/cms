// editor/src/components/document/PageDocument.jsx

import { useEffect, useImperativeHandle, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import { PageDocumentContext } from '@/contexts/PageDocumentContext';
import { usePageDocument } from '@/hooks/usePageDocument';
import AlignButtons from '@/components/document/AlignButtons';
import BackgroundMenu from '@/components/document/BackgroundMenu';
import DocumentMessage from '@/components/document/DocumentMessage';
import TextRowHandle from '@/components/document/TextRowHandle';
import RichTextToolbar from '@/components/fields/RichTextToolbar';
import LinkPopup from '@/components/fields/LinkPopup';
import SlashMenu from '@/components/fields/SlashMenu';
import AddButton from '@/components/AddButton';
import BlockPicker from '@/components/blocks/BlockPicker';

/**
 * PageDocument - a page's body or sidebar as one rich text editor, with content-type
 * blocks embedded in it. See usePageDocument for how it is stored.
 *
 * @param {Object}   ref           - Receives { save, readDraft, showAllErrors }
 * @param {Function} onDirtyChange - (dirty) => void
 * @param {Function} onErrorCountChange - (count) => void, for the errors that show; null
 *   once the document is gone
 * @param {boolean}  [hidden]     - Show only `children`; the document keeps its edits
 * @param {ReactNode} [children]   - Shown above the document, in its column
 * Other props are those of usePageDocument.
 */
export default function PageDocument({ ref, onDirtyChange, onErrorCountChange, hidden, children, ...props }) {
  const { page, field, byId, byName, editable } = props;
  const {
    editor,
    allowedTags,
    textStyles,
    canAlign,
    slash,
    updateSlash,
    dirty,
    save,
    readDraft,
    showAllErrors,
    errorCount,
    addBlockAtEnd,
    removeRow,
    message,
    onMessageAction,
    dismissMessage,
    context,
  } = usePageDocument(props);
  const [pickerOpen, setPickerOpen] = useState(false);

  useImperativeHandle(ref, () => ({ save, readDraft, showAllErrors }));

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    onErrorCountChange(errorCount);
    return () => onErrorCountChange(null);
  }, [errorCount, onErrorCountChange]);

  if (!editor) return null;

  return (
    <PageDocumentContext value={context}>
      {/* A bar across the whole column, so all that is below it is the page. As
          tall as the preview's bar beside it. The inset is the left edge of the
          centered column below (max-w-215), and the outdent puts the style
          menu's text, not its box, on that edge. */}
      {editable && !hidden && (
        <RichTextToolbar
          editor={editor}
          allowedTags={allowedTags}
          textStyles={textStyles}
          className="sticky top-14 z-9 border-b border-line bg-white [--toolbar-button:2.25rem] [--toolbar-icon:1rem] [--toolbar-inset:max(var(--gutter),(100%-53.75rem)/2)] [--toolbar-outdent:0.5rem] [--toolbar-text:0.9375rem] *:first:min-h-11.75"
        >
          {canAlign && <AlignButtons editor={editor} />}
          {context.backgrounds.length > 0 && (
            <BackgroundMenu editor={editor} backgrounds={context.backgrounds} />
          )}
        </RichTextToolbar>
      )}
      <div data-document className="@container/document px-(--gutter) py-7.5">
        <div className="mx-auto flex max-w-215 flex-col gap-5">
          {children}
          <div className={hidden ? 'hidden' : 'relative'}>
            <EditorContent editor={editor} />
            {editable && (
              <TextRowHandle
                editor={editor}
                backgrounds={context.backgrounds}
                onRemove={removeRow}
              />
            )}
          </div>
          {editable && !hidden && <AddButton onClick={() => setPickerOpen(true)}>Add Block</AddButton>}
          <DocumentMessage message={message} onAction={onMessageAction} onDismiss={dismissMessage} />
        </div>
      </div>
      <LinkPopup editor={editor} />
      <SlashMenu slash={slash} updateSlash={updateSlash} />

      {pickerOpen && (
        <BlockPicker
          allowedTypes={byId[page.content_type_id]?.schema.fields[field].allowedTypes || []}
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

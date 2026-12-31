// editor/src/components/fields/ContentField.jsx

import { useId, useState } from 'react';
import { EditorContent } from '@tiptap/react';
import AddButton from '@/components/AddButton';
import BlockPicker from '@/components/blocks/BlockPicker';
import DocumentMessage from '@/components/document/DocumentMessage';
import TextRowHandle from '@/components/document/TextRowHandle';
import { PageDocumentContext, usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { useContentDocument } from '@/hooks/useContentDocument';
import { useContentTypes } from '@/hooks/useContentTypes';
import { levelAbove } from '../../../../server/src/content.js';
import { Field } from './Field';
import LinkPopup from './LinkPopup';
import RichTextToolbar from './RichTextToolbar';
import SlashMenu from './SlashMenu';
import { controlClass } from './styles';

/**
 * ContentField - text with blocks in between, such as an item of an accordion. Works like
 * a page's body, within one field.
 *
 * @param {string}   name       - Field key
 * @param {Object}   schema     - { label, allowedTags, textStyles, allowedTypes, headingsBelow }
 * @param {Array}    value      - See server/src/content.js
 * @param {Function} onChange   - (newValue) => void
 * @param {string}   error      - Validation error message
 * @param {Object}   [itemErrors] - Messages about its blocks ("2.image")
 * @param {Object}   [siblings] - Values of the item or block that it is a field of
 */
export function ContentField(props) {
  const byName = usePageDocumentContext()?.byName;
  return byName ? <Editor {...props} byName={byName} /> : <WithTypes {...props} />;
}

/** Outside of a page document, such as on a layout, nothing has the content types yet. */
function WithTypes(props) {
  const { byName, loading, error } = useContentTypes();
  if (loading || error) {
    return (
      <Field schema={props.schema} name={props.name}>
        <p className="text-ink-muted">{error || 'Loading...'}</p>
      </Field>
    );
  }
  return <Editor {...props} byName={byName} />;
}

function Editor({ siblings, ...props }) {
  const above = levelAbove(props.schema, siblings);
  const [replaced, setReplaced] = useState(0);
  return (
    <ContentDocument
      key={`${above} ${replaced}`}
      above={above}
      onReplaced={() => setReplaced((n) => n + 1)}
      {...props}
    />
  );
}

function ContentDocument({
  name,
  schema,
  above,
  value,
  onChange,
  onReplaced,
  error,
  itemErrors = {},
  byName,
}) {
  const labelId = useId();
  const [pickerOpen, setPickerOpen] = useState(false);
  const {
    editor,
    allowedTags,
    slash,
    updateSlash,
    addBlockAtEnd,
    removeRow,
    message,
    onMessageAction,
    dismissMessage,
    context,
  } = useContentDocument({ schema, above, value, onChange, itemErrors, byName, labelId, onReplaced });

  if (!editor) return null;

  return (
    <PageDocumentContext value={context}>
      <Field schema={schema} name={name} labelId={labelId} error={error}>
        {/* data-document: a document of its own, whose drags the page's leaves alone */}
        <div data-document className={controlClass(error)}>
          <RichTextToolbar
            editor={editor}
            allowedTags={allowedTags}
            textStyles={schema.textStyles}
            className="border-b border-line"
          />
          {/* Room for the dots at the side */}
          <div className="flex flex-col gap-3 pt-3 pr-4 pb-2 pl-8">
            <div className="relative">
              <EditorContent editor={editor} />
              <TextRowHandle editor={editor} backgrounds={context.backgrounds} onRemove={removeRow} />
            </div>
            {schema.allowedTypes.length > 0 && (
              <AddButton onClick={() => setPickerOpen(true)}>Add Block</AddButton>
            )}
            <DocumentMessage message={message} onAction={onMessageAction} onDismiss={dismissMessage} />
          </div>
        </div>
      </Field>

      <LinkPopup editor={editor} />
      <SlashMenu slash={slash} updateSlash={updateSlash} />
      {pickerOpen && (
        <BlockPicker
          allowedTypes={schema.allowedTypes}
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

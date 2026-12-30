// editor/src/components/fields/RichTextField.jsx

import { useEffect, useRef, useId } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { useSlashMenu } from '@/hooks/useSlashMenu';
import { buildExtensions } from './richTextExtensions';
import RichTextToolbar from './RichTextToolbar';
import LinkPopup from './LinkPopup';
import SlashMenu from './SlashMenu';
import { Field } from './Field';
import { controlClass } from './styles';

/**
 * RichTextField - Tiptap-based editor for richText fields. Value is an HTML
 * string (the same shape the old textarea produced); empty content is
 * reported as '' so required-validation and derived titles behave.
 *
 * Toolbar and keyboard shortcuts follow the schema's `allowedTags` and `textStyles`.
 *
 * @param {string}   name      - Field key
 * @param {Object}   schema    - { label, description, required, allowedTags, textStyles }
 * @param {string}   value     - Current HTML
 * @param {Function} onChange  - (newHtml) => void
 * @param {string}   error     - Validation error message
 */
export function RichTextField({ name, schema, value = '', onChange, error }) {
  const labelId = useId();

  // Parents pass a fresh onChange closure each render, but useEditor only
  // captures its mount-time options - read the latest through a ref.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  const { slash, updateSlash, slashRender } = useSlashMenu();

  const editor = useEditor({
    extensions: buildExtensions(schema.allowedTags, slashRender, { textStyles: schema.textStyles }),
    content: value || '',
    editorProps: {
      attributes: {
        class: 'richtext-body min-h-24 w-full px-3.75 py-2 focus:outline-none',
        'aria-labelledby': labelId,
      },
    },
    onUpdate: ({ editor }) => {
      onChangeRef.current(editor.isEmpty ? '' : editor.getHTML());
    },
    // A menu floating over a stale position after the field loses focus reads
    // as broken; typing again re-opens it via the still-active suggestion.
    onBlur: () => updateSlash(null),
  });

  // Sync external value changes into the editor (e.g. EntryCard resetting the
  // draft after a save returns the server-sanitized HTML). Echoes of our own
  // onUpdate compare equal and no-op, so typing never loops.
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if ((value || '') !== current) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) return null;

  return (
    <Field schema={schema} name={name} labelId={labelId} error={error}>
      <div className={controlClass(error)}>
        <RichTextToolbar
          editor={editor}
          allowedTags={schema.allowedTags}
          textStyles={schema.textStyles}
          className="border-b border-line"
        />
        <EditorContent editor={editor} />
      </div>

      <LinkPopup editor={editor} />
      <SlashMenu slash={slash} updateSlash={updateSlash} />
    </Field>
  );
}

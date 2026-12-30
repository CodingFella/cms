// editor/src/components/fields/RichTextToolbar.jsx

import { useState } from 'react';
import { findParentNode } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { defaultBulletMarker } from './richTextLists';
import { DEFAULT_TAGS } from './richTextExtensions';
import { buildTextStyles, currentTextStyle } from './richTextStyles';
import TextStyleMenu from './TextStyleMenu';
import {
  BlockquoteIcon,
  BulletListIcon,
  LinkIcon,
  OrderedListIcon,
} from '@/components/icons';

// List style pickers, shown in the toolbar while the cursor is inside a list.
// Ordered lists ride on the native <ol type> attribute; bullet lists have no
// HTML equivalent, so the marker travels as a class (styled in index.css for
// editing and assets/css/components.css for the public site). Both must stay on the
// sanitizer's allowlist (server/src/sanitize.js) or they vanish on save.
const BULLET_MARKERS = [
  { value: 'disc', title: 'Disc bullets', glyph: '•' },
  { value: 'circle', title: 'Circle bullets', glyph: '◦' },
  { value: 'square', title: 'Square bullets', glyph: '▪' },
];
const ORDERED_TYPES = [
  { value: '1', title: 'Decimal numbering', glyph: '1.' },
  { value: 'a', title: 'Letter numbering', glyph: 'a.' },
  { value: 'i', title: 'Roman numbering', glyph: 'i.' },
];

function ToolbarButton({ active = false, disabled = false, title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      // Don't steal focus (and thereby the selection) from the editor.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-(--toolbar-button,1.5rem) min-w-(--toolbar-button,1.5rem) items-center justify-center rounded px-1 text-(length:--toolbar-text,0.75rem) font-medium
        disabled:cursor-default disabled:opacity-40
        ${active ? 'bg-panel-active' : 'text-ink-muted hover:bg-panel'}`}
    >
      {children}
    </button>
  );
}

/**
 * RichTextToolbar - formatting toolbar and selection bubble for a Tiptap
 * editor. Driven by `allowedTags`: a tag the sanitizer would strip on save
 * gets no button.
 *
 * @param {Object}   editor
 * @param {string[]} [allowedTags]
 * @param {string[]} [textStyles] - The schema's `textStyles`
 * @param {string}   [className] - Classes for the toolbar's frame. These
 *   variables can be set there (the selection bubble keeps the defaults):
 *   --toolbar-inset    side padding of its rows
 *   --toolbar-outdent  how far the first button sticks out past the inset
 *   --toolbar-button, --toolbar-icon, --toolbar-text  sizes
 */
export default function RichTextToolbar({ editor, allowedTags, textStyles, className = '' }) {
  const allowed = new Set(allowedTags || DEFAULT_TAGS);
  const styles = buildTextStyles(allowed, textStyles);

  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      if (!editor) return null;
      // Innermost list's style, or null when the cursor is outside a list
      // (getAttributes throws for types missing from the schema, hence the
      // isActive guards). A bullet list with no explicit marker shows the
      // depth-cycled default, and the picker highlights that.
      const inBulletList = editor.isActive('bulletList');
      const bulletDefault = inBulletList
        ? defaultBulletMarker(editor.state.selection)
        : null;
      return {
        bold: editor.isActive('bold'),
        italic: editor.isActive('italic'),
        textStyle: currentTextStyle(editor.state.selection),
        bulletList: inBulletList,
        orderedList: editor.isActive('orderedList'),
        blockquote: editor.isActive('blockquote'),
        link: editor.isActive('link'),
        bulletDefault,
        bulletMarker: inBulletList
          ? editor.getAttributes('bulletList').marker || bulletDefault
          : null,
        orderedType: editor.isActive('orderedList')
          ? editor.getAttributes('orderedList').type || '1'
          : null,
        // A link needs something to attach to: a selection, or a cursor
        // already inside an existing link.
        linkDisabled: editor.state.selection.empty && !editor.isActive('link'),
      };
    },
  });

  // Inline link row (opens under the toolbar; Enter applies, Escape cancels).
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');

  function toggleLinkRow() {
    if (linkOpen) {
      setLinkOpen(false);
      return;
    }
    setLinkUrl(editor.getAttributes('link').href || '');
    setLinkOpen(true);
  }

  function applyLink() {
    const href = linkUrl.trim();
    const chain = editor.chain().focus().extendMarkRange('link');
    if (href) {
      chain.setLink({ href }).run();
    } else {
      chain.unsetLink().run();
    }
    setLinkOpen(false);
  }

  function removeLink() {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setLinkOpen(false);
  }

  // Restyle the innermost list of the given type around the cursor. This must
  // target ONE node: updateAttributes would also restyle every ancestor list
  // of the same type when the cursor sits in a nested list.
  function setListAttr(typeName, attrs) {
    const found = findParentNode((n) => n.type.name === typeName)(editor.state.selection);
    if (!found) return;
    // Re-picking the current style must not dispatch: the doc wouldn't
    // change, but the transaction would still fire onUpdate and mark the
    // entry dirty.
    if (Object.entries(attrs).every(([k, v]) => found.node.attrs[k] === v)) return;
    editor
      .chain()
      .focus()
      .command(({ tr }) => {
        tr.setNodeMarkup(found.pos, undefined, { ...found.node.attrs, ...attrs });
        return true;
      })
      .run();
  }

  if (!state) return null;

  // With only plain text there is nothing to choose.
  const styleMenu = (className) =>
    styles.length > 1 && (
      <>
        <TextStyleMenu
          styles={styles}
          current={state.textStyle}
          onSelect={(style) => style.apply(editor.chain().focus()).run()}
          className={className}
        />
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
      </>
    );

  return (
    <div className={className}>
      {/* Toolbar - only controls whose tags survive the sanitizer. */}
      <div className="flex flex-wrap items-center gap-0.5 px-(--toolbar-inset,0.5rem) py-1 *:first:-ml-(--toolbar-outdent,0px)">
        {/* As wide as its longest name, so the buttons after it stay put. */}
        {styleMenu('w-[9.5em]')}
        {allowed.has('strong') && (
          <ToolbarButton
            title="Bold"
            active={state.bold}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <span className="font-bold">B</span>
          </ToolbarButton>
        )}
        {allowed.has('em') && (
          <ToolbarButton
            title="Italic"
            active={state.italic}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <span className="font-serif italic">I</span>
          </ToolbarButton>
        )}

        {(allowed.has('ul') || allowed.has('ol') || allowed.has('blockquote')) && (
          <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        )}
        {allowed.has('ul') && (
          <ToolbarButton
            title="Bullet list"
            active={state.bulletList}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <BulletListIcon className="size-(--toolbar-icon,0.75rem)" />
          </ToolbarButton>
        )}
        {allowed.has('ol') && (
          <ToolbarButton
            title="Numbered list"
            active={state.orderedList}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <OrderedListIcon className="size-(--toolbar-icon,0.75rem)" />
          </ToolbarButton>
        )}
        {allowed.has('blockquote') && (
          <ToolbarButton
            title="Blockquote"
            active={state.blockquote}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <BlockquoteIcon className="size-(--toolbar-icon,0.75rem)" />
          </ToolbarButton>
        )}

        {allowed.has('a') && (
          <>
            <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            <ToolbarButton
              title="Link"
              active={state.link || linkOpen}
              disabled={state.linkDisabled && !linkOpen}
              onClick={toggleLinkRow}
            >
              <LinkIcon className="size-(--toolbar-icon,0.75rem)" />
            </ToolbarButton>
          </>
        )}

        {/* List style pickers - contextual, so they sit at the end of the
            toolbar where appearing/disappearing shifts nothing else. */}
        {state.bulletMarker && (
          <>
            <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            {BULLET_MARKERS.map((m) => (
              <ToolbarButton
                key={m.value}
                title={m.title}
                active={state.bulletMarker === m.value}
                onClick={() =>
                  // Picking this depth's default stores null (clean <ul>);
                  // anything else is an explicit class.
                  setListAttr('bulletList', {
                    marker: m.value === state.bulletDefault ? null : m.value,
                  })
                }
              >
                {m.glyph}
              </ToolbarButton>
            ))}
          </>
        )}
        {state.orderedType && (
          <>
            <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            {ORDERED_TYPES.map((t) => (
              <ToolbarButton
                key={t.value}
                title={t.title}
                active={state.orderedType === t.value}
                onClick={() =>
                  setListAttr('orderedList', {
                    type: t.value === '1' ? null : t.value,
                  })
                }
              >
                {t.glyph}
              </ToolbarButton>
            ))}
          </>
        )}
      </div>

      {linkOpen && (
        <div className="flex items-center gap-1.5 border-t border-line bg-panel px-(--toolbar-inset,0.5rem) py-1">
          <input
            type="url"
            autoFocus
            value={linkUrl}
            placeholder="https://…"
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              } else if (e.key === 'Escape') {
                setLinkOpen(false);
              }
            }}
            className="min-w-0 flex-1 rounded-control border border-line-control bg-white px-2 py-0.5 text-xs outline-none focus:border-ink"
          />
          <button
            type="button"
            onClick={applyLink}
            className="rounded-control px-2 py-0.5 text-xs font-medium hover:bg-panel-active"
          >
            Apply
          </button>
          {state.link && (
            <button
              type="button"
              onClick={removeLink}
              className="rounded-control px-2 py-0.5 text-xs font-medium hover:bg-panel-active"
            >
              Remove
            </button>
          )}
        </div>
      )}

      {/* Selection bubble: the high-frequency marks, floating at the
          selection, and the style of its paragraph. Other block-level actions
          stay in the static toolbar and the slash menu. Appended to <body>: the card's rearrange-mode wrapper
          is overflow-hidden and would clip it. */}
      {(allowed.has('strong') || allowed.has('em') || allowed.has('a')) && (
        <BubbleMenu
          editor={editor}
          appendTo={() => document.body}
          options={{ placement: 'top', offset: 6 }}
          shouldShow={({ editor, from, to }) =>
            editor.isEditable &&
            editor.isFocused &&
            from !== to &&
            !editor.state.selection.node // a selected block, not text
          }
          className="flex items-center gap-0.5 rounded border border-line-strong bg-white p-0.5 shadow-lg"
        >
          {styleMenu('')}
          {allowed.has('strong') && (
            <ToolbarButton
              title="Bold"
              active={state.bold}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <span className="font-bold">B</span>
            </ToolbarButton>
          )}
          {allowed.has('em') && (
            <ToolbarButton
              title="Italic"
              active={state.italic}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <span className="font-serif italic">I</span>
            </ToolbarButton>
          )}
          {allowed.has('a') && (
            <ToolbarButton
              title="Link"
              active={state.link || linkOpen}
              onClick={toggleLinkRow}
            >
              <LinkIcon className="size-(--toolbar-icon,0.75rem)" />
            </ToolbarButton>
          )}
        </BubbleMenu>
      )}
    </div>
  );
}

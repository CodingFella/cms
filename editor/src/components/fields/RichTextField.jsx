// editor/src/components/fields/RichTextField.jsx

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { findParentNode } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { MarkerBulletList, defaultBulletMarker } from './richTextLists';
import { buildSlashItems, slashExtension } from './richTextSlash';
import {
  BlockquoteIcon,
  BulletListIcon,
  LinkIcon,
  OrderedListIcon,
} from '@/components/icons';

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

// What the toolbar offers when a richText field declares no allowedTags.
// (The server falls back to sanitize-html's broad defaults in that case, so
// anything this editor can produce survives the save.)
const DEFAULT_TAGS = ['p', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote'];

// List style pickers, shown in the toolbar while the cursor is inside a list.
// Ordered lists ride on the native <ol type> attribute; bullet lists have no
// HTML equivalent, so the marker travels as a class (styled in index.css for
// editing and assets/css/main.css for the public site). Both must stay on the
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

// Row icons for the slash menu, keyed by slash item `key` (richTextSlash.js).
const SLASH_GLYPHS = {
  paragraph: '¶',
  h2: 'H2',
  h3: 'H3',
  ul: <BulletListIcon className="mx-auto h-3 w-3" />,
  ol: <OrderedListIcon className="mx-auto h-3 w-3" />,
  blockquote: <BlockquoteIcon className="mx-auto h-3 w-3" />,
};

/**
 * Configure StarterKit from the schema's allowedTags so the editor can only
 * produce markup the server-side sanitizer (server/src/sanitize.js) will keep.
 * Anything else would silently disappear on save - WYSIWYG would lie.
 * @param {string[] | undefined} allowedTags
 * @param {() => Object} slashRender - Suggestion render lifecycle for the slash menu
 */
function buildExtensions(allowedTags, slashRender) {
  const allowed = new Set(allowedTags || DEFAULT_TAGS);
  const levels = HEADING_TAGS.filter((t) => allowed.has(t)).map((t) => Number(t[1]));

  /** @type {Object<string, any>} */
  const options = {
    // Never offered: the sanitizer strips these tags from every richText
    // field in this repo, and the public-site CSS has no styles for them.
    code: false,
    codeBlock: false,
    strike: false,
    underline: false,
    horizontalRule: false,
    // Keeps an empty <p></p> out of the saved HTML when the doc ends on a
    // heading/list/blockquote (press Enter there to continue instead).
    trailingNode: false,
  };

  options.heading = levels.length ? { levels } : false;
  if (!allowed.has('strong')) options.bold = false;
  if (!allowed.has('em')) options.italic = false;
  // Always off in StarterKit: replaced by MarkerBulletList below when allowed.
  options.bulletList = false;
  if (!allowed.has('ol')) options.orderedList = false;
  if (!allowed.has('blockquote')) options.blockquote = false;
  if (!allowed.has('br')) options.hardBreak = false;
  options.link = allowed.has('a')
    ? {
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        // The sanitizer only keeps href/title on <a>; don't emit attributes
        // that vanish on save.
        HTMLAttributes: { target: null, rel: null },
      }
    : false;

  /** @type {import('@tiptap/core').Extensions} */
  const extensions = [StarterKit.configure(options)];
  if (allowed.has('ul')) extensions.push(MarkerBulletList);

  const slashItems = buildSlashItems(allowed);
  extensions.push(
    Placeholder.configure({
      placeholder: slashItems.length ? "Type '/' for commands…" : 'Write something…',
    }),
  );
  if (slashItems.length) extensions.push(slashExtension(slashItems, slashRender));

  return extensions;
}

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
      className={`flex h-6 min-w-6 items-center justify-center rounded px-1 text-xs font-medium
        disabled:cursor-default disabled:opacity-40
        ${active ? 'bg-gray-200 text-gray-900' : 'cursor-pointer text-gray-500 hover:bg-gray-100'}`}
    >
      {children}
    </button>
  );
}

/**
 * RichTextField - Tiptap-based editor for richText fields. Value is an HTML
 * string (the same shape the old textarea produced); empty content is
 * reported as '' so required-validation and derived titles behave.
 *
 * The toolbar is driven by the schema's `allowedTags`: a tag the sanitizer
 * would strip on save gets no button and no keyboard shortcut.
 *
 * @param {string}   name      - Field key
 * @param {Object}   schema    - { label, description, required, allowedTags }
 * @param {string}   value     - Current HTML
 * @param {Function} onChange  - (newHtml) => void
 * @param {string}   error     - Validation error message
 */
export function RichTextField({ name, schema, value = '', onChange, error }) {
  const { label, description, required } = schema;
  const allowed = new Set(schema.allowedTags || DEFAULT_TAGS);
  const labelId = `field-${name}-label`;

  // Parents pass a fresh onChange closure each render, but useEditor only
  // captures its mount-time options - read the latest through a ref.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Slash menu: { items, index, rect, exec } while open, else null. The ref
  // mirrors the state because the Suggestion plugin's keyboard handler needs
  // synchronous access; everything it closes over is render-stable.
  const [slash, setSlash] = useState(null);
  const slashRef = useRef(null);
  function updateSlash(next) {
    slashRef.current = next;
    setSlash(next);
  }

  function slashRender() {
    const fromProps = (props, index) => {
      if (!props.items.length) return null;
      let rect;
      try {
        // coordsAtPos needs real layout; jsdom (tests) throws or returns junk.
        rect = props.clientRect?.() || null;
      } catch {
        rect = null;
      }
      return { items: props.items, index, rect, exec: props.command };
    };
    return {
      onStart: (props) => updateSlash(fromProps(props, 0)),
      onUpdate: (props) => {
        const kept = Math.min(
          slashRef.current?.index ?? 0,
          Math.max(props.items.length - 1, 0),
        );
        updateSlash(fromProps(props, kept));
      },
      // Escape is dismissed by the Suggestion plugin itself (then onExit).
      onKeyDown: ({ event }) => {
        const cur = slashRef.current;
        if (!cur) return false;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const delta = event.key === 'ArrowDown' ? 1 : -1;
          updateSlash({
            ...cur,
            index: (cur.index + delta + cur.items.length) % cur.items.length,
          });
          return true;
        }
        if (event.key === 'Enter') {
          cur.exec(cur.items[cur.index]);
          return true;
        }
        return false;
      },
      onExit: () => updateSlash(null),
    };
  }

  const editor = useEditor({
    extensions: buildExtensions(schema.allowedTags, slashRender),
    content: value || '',
    editorProps: {
      attributes: {
        class: 'richtext-body min-h-24 w-full px-2 py-1.5 text-sm focus:outline-none',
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
        h2: editor.isActive('heading', { level: 2 }),
        h3: editor.isActive('heading', { level: 3 }),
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

  if (!editor || !state) return null;

  return (
    <div className="flex w-full flex-col gap-1">
      <span id={labelId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </span>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      <div
        className={`w-full rounded border bg-white focus-within:ring-1 focus-within:ring-gray-400
          ${error ? 'border-brand-red' : 'border-gray-500'}`}
      >
        {/* Toolbar - only controls whose tags survive the sanitizer. */}
        <div className="flex flex-wrap items-center gap-0.5 border-b border-gray-200 px-1.5 py-1">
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

          {(allowed.has('h2') || allowed.has('h3')) && (
            <span className="mx-1 h-4 w-px bg-gray-200" aria-hidden="true" />
          )}
          {allowed.has('h2') && (
            <ToolbarButton
              title="Heading 2"
              active={state.h2}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            >
              H2
            </ToolbarButton>
          )}
          {allowed.has('h3') && (
            <ToolbarButton
              title="Heading 3"
              active={state.h3}
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
            >
              H3
            </ToolbarButton>
          )}

          {(allowed.has('ul') || allowed.has('ol') || allowed.has('blockquote')) && (
            <span className="mx-1 h-4 w-px bg-gray-200" aria-hidden="true" />
          )}
          {allowed.has('ul') && (
            <ToolbarButton
              title="Bullet list"
              active={state.bulletList}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <BulletListIcon className="h-3 w-3" />
            </ToolbarButton>
          )}
          {allowed.has('ol') && (
            <ToolbarButton
              title="Numbered list"
              active={state.orderedList}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <OrderedListIcon className="h-3 w-3" />
            </ToolbarButton>
          )}
          {allowed.has('blockquote') && (
            <ToolbarButton
              title="Blockquote"
              active={state.blockquote}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <BlockquoteIcon className="h-3 w-3" />
            </ToolbarButton>
          )}

          {allowed.has('a') && (
            <>
              <span className="mx-1 h-4 w-px bg-gray-200" aria-hidden="true" />
              <ToolbarButton
                title="Link"
                active={state.link || linkOpen}
                disabled={state.linkDisabled && !linkOpen}
                onClick={toggleLinkRow}
              >
                <LinkIcon className="h-3 w-3" />
              </ToolbarButton>
            </>
          )}

          {/* List style pickers - contextual, so they sit at the end of the
              toolbar where appearing/disappearing shifts nothing else. */}
          {state.bulletMarker && (
            <>
              <span className="mx-1 h-4 w-px bg-gray-200" aria-hidden="true" />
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
              <span className="mx-1 h-4 w-px bg-gray-200" aria-hidden="true" />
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
          <div className="flex items-center gap-1.5 border-b border-gray-200 bg-gray-100 px-1.5 py-1">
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
              className="min-w-0 flex-1 rounded border border-gray-400 bg-white px-2 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
            <button
              type="button"
              onClick={applyLink}
              className="cursor-pointer rounded px-2 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-200"
            >
              Apply
            </button>
            {state.link && (
              <button
                type="button"
                onClick={removeLink}
                className="cursor-pointer rounded px-2 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-200"
              >
                Remove
              </button>
            )}
          </div>
        )}

        <EditorContent editor={editor} />

        {/* Selection bubble: the high-frequency marks, floating at the
            selection. Block-level actions stay in the static toolbar and the
            slash menu. Appended to <body>: the card's rearrange-mode wrapper
            is overflow-hidden and would clip it. */}
        {(allowed.has('strong') || allowed.has('em') || allowed.has('a')) && (
          <BubbleMenu
            editor={editor}
            appendTo={() => document.body}
            options={{ placement: 'top', offset: 6 }}
            shouldShow={({ editor, from, to }) =>
              editor.isEditable && editor.isFocused && from !== to
            }
            className="flex items-center gap-0.5 rounded border border-gray-300 bg-white p-0.5 shadow-lg"
          >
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
                <LinkIcon className="h-3 w-3" />
              </ToolbarButton>
            )}
          </BubbleMenu>
        )}
      </div>

      {/* Slash menu - portaled to <body> for the same clipping reason. */}
      {slash &&
        slash.rect &&
        createPortal(
          <div
            role="listbox"
            aria-label="Insert block"
            className="fixed z-50 w-44 overflow-hidden rounded border border-gray-300 bg-white py-1 shadow-lg"
            style={{ left: slash.rect.left, top: slash.rect.bottom + 4 }}
          >
            {slash.items.map((item, i) => (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={i === slash.index}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => updateSlash({ ...slash, index: i })}
                onClick={() => slash.exec(item)}
                className={`flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-sm
                  ${i === slash.index ? 'bg-gray-100' : ''}`}
              >
                <span className="w-6 shrink-0 text-center text-xs font-medium text-gray-500">
                  {SLASH_GLYPHS[item.key]}
                </span>
                {item.title}
              </button>
            ))}
          </div>,
          document.body,
        )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

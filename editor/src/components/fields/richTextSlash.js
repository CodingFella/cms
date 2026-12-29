// editor/src/components/fields/richTextSlash.js
//
// Slash-command menu logic for RichTextField: type "/" to insert or convert
// blocks, Notion-style. Pure item building/filtering lives here (JSX-free and
// unit-testable); RichTextField renders the menu and owns its state.
//
// Items are gated by the schema's allowedTags, same as the toolbar: the menu
// can only produce markup the sanitizer keeps (server/src/sanitize.js).

import { Extension } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion from '@tiptap/suggestion';

/**
 * Build the slash menu items a schema permits. Each item carries a stable
 * `key` (RichTextField maps it to an icon), a title, search keywords, and a
 * command run with the editor and the range of the typed "/query" text.
 *
 * @param {Set<string>} allowed - allowedTags as a Set
 */
export function buildSlashItems(allowed) {
  const items = [];

  // "Text" exists to convert a heading/quote back; without those there is
  // nothing to convert from, so it would be dead weight.
  if (allowed.has('h2') || allowed.has('h3') || allowed.has('blockquote')) {
    items.push({
      key: 'paragraph',
      title: 'Text',
      keywords: 'paragraph plain text',
      command: (editor, range) =>
        editor.chain().focus().deleteRange(range).setParagraph().run(),
    });
  }
  if (allowed.has('h2')) {
    items.push({
      key: 'h2',
      title: 'Heading 2',
      keywords: 'h2 heading title section',
      command: (editor, range) =>
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run(),
    });
  }
  if (allowed.has('h3')) {
    items.push({
      key: 'h3',
      title: 'Heading 3',
      keywords: 'h3 heading subtitle subsection',
      command: (editor, range) =>
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run(),
    });
  }
  if (allowed.has('ul')) {
    items.push({
      key: 'ul',
      title: 'Bullet list',
      keywords: 'ul unordered bullets dots',
      command: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleBulletList().run(),
    });
  }
  if (allowed.has('ol')) {
    items.push({
      key: 'ol',
      title: 'Numbered list',
      keywords: 'ol ordered numbers',
      command: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
    });
  }
  if (allowed.has('blockquote')) {
    items.push({
      key: 'blockquote',
      title: 'Blockquote',
      keywords: 'quote citation',
      command: (editor, range) =>
        editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
    });
  }

  return items;
}

/**
 * Case-insensitive substring match on title + keywords.
 * @param {Array<{key: string, title: string, keywords: string, command: Function}>} items
 * @param {string} query
 */
export function filterSlashItems(items, query) {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(q) || item.keywords.includes(q),
  );
}

/**
 * The Tiptap extension wiring the Suggestion plugin to the items above.
 * Escape-dismissal is handled by the plugin itself.
 *
 * @param {Array<{key: string, title: string, keywords: string, command: Function}>} items
 * @param {() => Object} render - Suggestion render lifecycle
 *   ({ onStart, onUpdate, onKeyDown, onExit }); supplied by RichTextField.
 */
export function slashExtension(items, render) {
  return Extension.create({
    name: 'slashCommand',
    addProseMirrorPlugins() {
      return [
        Suggestion({
          editor: this.editor,
          pluginKey: new PluginKey('slashCommand'),
          char: '/',
          allowSpaces: false,
          items: ({ query }) => filterSlashItems(items, query),
          command: ({ editor, range, props }) => props.command(editor, range),
          render,
        }),
      ];
    },
  });
}

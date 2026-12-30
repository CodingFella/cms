// editor/src/components/fields/richTextStyles.js
//
// Paragraph styles of rich text: plain text, lead and headings. The toolbar's
// style menu and the slash menu both offer what buildTextStyles returns.

import Paragraph from '@tiptap/extension-paragraph';
import { Plugin, PluginKey } from '@tiptap/pm/state';

/**
 * Paragraph with a "lead" style, for opening text in larger type. It travels
 * as <p class="lead">, which the sanitizer (server/src/sanitize.js) keeps only
 * for fields with "lead" in their schema's `textStyles`.
 *
 * Only for paragraphs that stand by themselves, not in a list or quote.
 */
export const LeadParagraph = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      lead: {
        default: false,
        keepOnSplit: false, // Enter at the end goes back to plain text
        parseHTML: (el) => el.classList.contains('lead'),
        renderHTML: (attrs) => (attrs.lead ? { class: 'lead' } : {}),
      },
    };
  },

  addCommands() {
    return {
      // setNode keeps the attributes a node already has, so say it's off.
      setParagraph:
        () =>
        ({ commands }) =>
          commands.setNode(this.name, { lead: false }),
      setLead:
        () =>
        ({ chain }) =>
          chain()
            .command(({ state, commands }) =>
              state.selection.$from.depth > 1 ? commands.clearNodes() : true,
            )
            .setNode(this.name, { lead: true })
            .run(),
    };
  },

  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      // In an empty lead, Backspace removes the style before the line.
      Backspace: () => {
        const { empty, $from } = this.editor.state.selection;
        if (!empty || !$from.parent.attrs.lead || $from.parent.content.size) return false;
        return this.editor.commands.setParagraph();
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('leadAtTopLevel'),
        appendTransaction(transactions, _, { doc, tr }) {
          if (!transactions.some((t) => t.docChanged)) return null;
          doc.descendants((node, pos, parent) => {
            if (node.attrs.lead && parent !== doc) tr.setNodeAttribute(pos, 'lead', false);
          });
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});

/**
 * The styles a field permits. Just "Text" when there is nothing to switch to.
 *
 * @param {Set<string>} allowed - allowedTags as a Set
 * @param {string[]} [textStyles] - The schema's `textStyles`
 * @returns {{ key: string, title: string, keywords: string, apply: Function }[]}
 *   `apply` adds the style to a command chain
 */
export function buildTextStyles(allowed, textStyles = []) {
  const styles = [
    {
      key: 'paragraph',
      title: 'Text',
      keywords: 'paragraph plain text',
      apply: (chain) => chain.setParagraph(),
    },
  ];
  if (textStyles.includes('lead')) {
    styles.push({
      key: 'lead',
      title: 'Lead',
      keywords: 'lead intro large big opening',
      apply: (chain) => chain.setLead(),
    });
  }
  if (allowed.has('h2')) {
    styles.push({
      key: 'h2',
      title: 'Heading 2',
      keywords: 'h2 heading title section',
      apply: (chain) => chain.setNode('heading', { level: 2 }),
    });
  }
  if (allowed.has('h3')) {
    styles.push({
      key: 'h3',
      title: 'Heading 3',
      keywords: 'h3 heading subtitle subsection',
      apply: (chain) => chain.setNode('heading', { level: 3 }),
    });
  }
  return styles;
}

/** Key of the style at the cursor, or where the selection starts. */
export function currentTextStyle(selection) {
  const node = selection.node ?? selection.$from.parent; // a whole one, or the text at the cursor
  if (node.type.name === 'heading') return `h${node.attrs.level}`;
  return node.attrs.lead ? 'lead' : 'paragraph';
}

/** What an empty heading or lead says, e.g. "Heading 2"; null for plain text. */
export function styleHint(node) {
  if (node.type.name === 'heading') return `Heading ${node.attrs.level}`;
  return node.attrs.lead ? 'Lead' : null;
}

const ROW_NAMES = { bulletList: 'Bullet list', orderedList: 'Numbered list', blockquote: 'Quote' };

/** What to call a paragraph, heading, list or quote. */
export const textRowName = (node) => ROW_NAMES[node.type.name] ?? styleHint(node) ?? 'Text';

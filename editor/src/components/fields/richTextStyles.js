// editor/src/components/fields/richTextStyles.js
//
// Paragraph styles of rich text: plain text, lead and headings. The toolbar's
// style menu and the slash menu both offer what buildTextStyles returns.

import Paragraph from '@tiptap/extension-paragraph';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { LISTS, isList } from './richTextLists';

const leadAttribute = {
  default: false,
  parseHTML: (el) => el.classList.contains('lead'),
  renderHTML: (attrs) => (attrs.lead ? { class: 'lead' } : {}),
};

/**
 * Switches the selected lists, and the text selected along with them, to lead or
 * back. Returns false if there is no list to do that to.
 */
const styleLists =
  (lead) =>
  ({ state, tr, dispatch }) => {
    const { paragraph } = state.schema.nodes;
    const lists = [];
    const text = [];
    const { from, to } = tr.selection;
    tr.doc.nodesBetween(from, to, (node, pos) => {
      if (isList(node)) lists.push({ node, pos });
      else if (node.isTextblock) text.push({ node, pos });
      return false; // only what is directly on the page
    });
    // "Text" in a list that isn't lead takes the text out of the list instead.
    if (!lists.some(({ node }) => lead || node.attrs.lead)) return false;
    if (dispatch) {
      for (const { node, pos } of lists) {
        if (node.attrs.lead !== lead) tr.setNodeAttribute(pos, 'lead', lead);
      }
      for (const { node, pos } of text) {
        const attrs = { ...node.attrs, lead };
        if (!node.hasMarkup(paragraph, attrs)) tr.setNodeMarkup(pos, paragraph, attrs);
      }
    }
    return true;
  };

/**
 * Paragraph with a "lead" style, for opening text in larger type. It travels
 * as <p class="lead">, which the sanitizer (server/src/sanitize.js) keeps only
 * for fields with "lead" in their schema's `textStyles`.
 *
 * A list has the style as a whole (<ul class="lead">), so that its bullets and
 * numbers grow along and new items get it too. Otherwise it is only for paragraphs
 * that stand by themselves: not for those in a list or quote, or for a list in a list.
 */
export const LeadParagraph = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      lead: {
        ...leadAttribute,
        keepOnSplit: false, // Enter at the end goes back to plain text
      },
    };
  },

  addGlobalAttributes() {
    return [{ types: LISTS, attributes: { lead: leadAttribute } }];
  },

  addCommands() {
    return {
      // setNode keeps the attributes a node already has, so say it's off.
      setParagraph:
        () =>
        ({ commands }) =>
          commands.first([
            styleLists(false),
            ({ commands }) => commands.setNode(this.name, { lead: false }),
          ]),
      setLead:
        () =>
        ({ commands }) =>
          commands.first([
            styleLists(true),
            ({ chain }) =>
              chain()
                .command(({ state, commands }) =>
                  state.selection.$from.depth > 1 ? commands.clearNodes() : true,
                )
                .setNode(this.name, { lead: true })
                .run(),
          ]),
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

// h1 is the page's own title.
const HEADINGS = [
  { level: 2, keywords: 'title section' },
  { level: 3, keywords: 'subtitle subsection' },
  { level: 4, keywords: 'subsection' },
  { level: 5, keywords: 'subsection' },
];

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
  for (const { level, keywords } of HEADINGS) {
    if (!allowed.has(`h${level}`)) continue;
    styles.push({
      key: `h${level}`,
      title: `Heading ${level}`,
      keywords: `h${level} heading ${keywords}`,
      apply: (chain) => chain.setNode('heading', { level }),
    });
  }
  return styles;
}

/** Key of the style at the cursor, or where the selection starts. */
export function currentTextStyle(selection) {
  const node = selection.node ?? selection.$from.parent; // a whole one, or the text at the cursor
  if (node.type.name === 'heading') return `h${node.attrs.level}`;
  const onPage = selection.$from.node(1); // the list, for text in one
  return node.attrs.lead || onPage?.attrs.lead ? 'lead' : 'paragraph';
}

/** What an empty heading or lead says, e.g. "Heading 2"; null for plain text. */
export function styleHint(node) {
  if (node.type.name === 'heading') return `Heading ${node.attrs.level}`;
  return node.attrs.lead ? 'Lead' : null;
}

const ROW_NAMES = { bulletList: 'Bullet list', orderedList: 'Numbered list', blockquote: 'Quote' };

/** What to call a paragraph, heading, list or quote. */
export const textRowName = (node) => ROW_NAMES[node.type.name] ?? styleHint(node) ?? 'Text';

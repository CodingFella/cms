// editor/src/components/fields/richTextExtensions.js
//
// Tiptap setup shared by the richText field and the page document.

import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { ListColumnsAttribute, ListToggle, MarkerBulletList } from './richTextLists';
import { LinkPopupState } from './richTextLinks';
import { buildSlashItems, slashExtension } from './richTextSlash';
import { LeadParagraph, styleHint } from './richTextStyles';

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

// What the toolbar offers when a richText field declares no allowedTags.
// (The server falls back to sanitize-html's broad defaults in that case, so
// anything this editor can produce survives the save.)
export const DEFAULT_TAGS = ['p', 'br', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote'];

/**
 * Configure StarterKit from the schema's allowedTags so the editor can only
 * produce markup the server-side sanitizer (server/src/sanitize.js) will keep.
 * Anything else would silently disappear on save - WYSIWYG would lie.
 * @param {string[] | undefined} allowedTags
 * @param {() => Object} slashRender - Suggestion render lifecycle for the slash menu
 * @param {Object}   [extra]
 * @param {Array}    [extra.slashItems]  - More slash items, after the text ones
 * @param {string[]} [extra.textStyles]  - The schema's `textStyles`
 * @param {string}   [extra.placeholder]
 * @param {Object}   [extra.starterKit]  - StarterKit options to override
 */
export function buildExtensions(allowedTags, slashRender, extra = {}) {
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

  // Replaced by LeadParagraph below.
  const hasLead = extra.textStyles?.includes('lead');
  if (hasLead) options.paragraph = false;

  Object.assign(options, extra.starterKit);

  /** @type {import('@tiptap/core').Extensions} */
  const extensions = [StarterKit.configure(options)];
  if (allowed.has('a')) extensions.push(LinkPopupState);
  if (hasLead) extensions.push(LeadParagraph);
  if (allowed.has('ul')) extensions.push(MarkerBulletList);
  if (allowed.has('ul') || allowed.has('ol')) extensions.push(ListColumnsAttribute, ListToggle);

  const slashItems = [
    ...buildSlashItems(allowed, extra.textStyles),
    ...(extra.slashItems || []),
  ];
  const hint =
    extra.placeholder || (slashItems.length ? "Type '/' for commands…" : 'Write something…');
  extensions.push(
    Placeholder.configure({
      placeholder: ({ node }) => styleHint(node) ?? hint,
    }),
  );
  if (slashItems.length) extensions.push(slashExtension(slashItems, slashRender));

  return extensions;
}

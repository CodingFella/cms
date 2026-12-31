// src/sanitize.js
// Strip disallowed HTML from richText fields on save, per the schema's
// allowedTags. Runs unconditionally in createEntry/updateEntry — unlike
// validation, sanitization must not be skippable for drafts.

import sanitizeHtml from 'sanitize-html';
import { isContent } from './content.js';
import { schemaOf } from './types/registry.js';

const ALLOWED_ATTRIBUTES = {
  a: ['href', 'title'],
  // List numbering from the editor's style picker (RichTextField), plus
  // `start` so pasted list fragments keep their numbering.
  ul: [{ name: 'role', values: ['list'] }], // only from listRole
  ol: [{ name: 'type', values: ['1', 'a', 'A', 'i', 'I'] }, 'start'],
};

// Bullet markers have no HTML attribute equivalent, so they travel as classes
// (RichTextField sets them; assets/css/components.css styles them). A bare <ul>
// means "auto" - markers cycle with nesting depth - so list-disc appears only
// as an explicit override of that cycle. Any other class is stripped.
// Columns work the same way, for both kinds of list.
const LIST_COLUMNS = ['list-columns-2', 'list-columns-3'];
const ALLOWED_CLASSES = {
  ul: ['list-disc', 'list-circle', 'list-square', 'list-none', ...LIST_COLUMNS],
  ol: LIST_COLUMNS,
};

/**
 * Safari doesn't tell screen readers about a list whose bullets CSS took away,
 * unless it has this role. No other list needs it.
 */
function listRole(tagName, { role, ...attribs }) {
  const isBare = attribs.class?.split(/\s+/).includes('list-none');
  return { tagName, attribs: isBare ? { ...attribs, role: 'list' } : attribs };
}

function sanitizeRichText(value, fieldDef) {
  if (typeof value !== 'string') return value;
  return sanitizeHtml(value, {
    allowedTags: fieldDef.allowedTags || sanitizeHtml.defaults.allowedTags,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    transformTags: { ul: listRole },
    // Lead text (class="lead" on a paragraph or list), only where the schema offers them.
    allowedClasses: fieldDef.textStyles?.includes('lead')
      ? {
          p: ['lead'],
          ul: [...ALLOWED_CLASSES.ul, 'lead'],
          ol: [...ALLOWED_CLASSES.ol, 'lead'],
        }
      : ALLOWED_CLASSES,
  });
}

/**
 * Walk a schema's fields and sanitize every richText value, including
 * richText nested inside list-of-object fields (e.g. accordion items), and the text and
 * blocks of content fields.
 * Returns a new fields object; the input is not mutated.
 * @param {{ fields: Object }} schema - schema.json (or a list field's `of`)
 * @param {Object} fields - field values to sanitize
 * @returns {Object}
 */
export function sanitizeFields(schema, fields) {
  if (!fields || !schema?.fields) return fields;

  const out = { ...fields };
  for (const [name, def] of Object.entries(schema.fields)) {
    const value = out[name];
    if (value === undefined || value === null) continue;

    if (def.type === 'richText') {
      out[name] = sanitizeRichText(value, def);
    } else if (def.type === 'content') {
      // HTML by itself is text. What isn't content stays: it is refused, and never printed.
      const content = typeof value === 'string' && value ? [{ text: value }] : value;
      if (isContent(content)) out[name] = sanitizeContent(content, def);
    } else if (
      def.type === 'list' &&
      def.of?.type === 'object' &&
      Array.isArray(value)
    ) {
      out[name] = value.map((item) => sanitizeFields(def.of, item));
    }
  }
  return out;
}

/**
 * A block of an unknown type is left out: its template, once it has one, would print
 * what is stored now.
 */
const sanitizeContent = (value, def) =>
  value.flatMap(({ text, type, fields }) => {
    if (type === undefined) return [{ text: sanitizeRichText(text, def) }];
    const schema = schemaOf(type);
    return schema ? [{ type, fields: sanitizeFields(schema, fields) }] : [];
  });

// src/sanitize.js
// Strip disallowed HTML from richText fields on save, per the schema's
// allowedTags. Runs unconditionally in createEntry/updateEntry — unlike
// validation, sanitization must not be skippable for drafts.

import sanitizeHtml from 'sanitize-html';

const ALLOWED_ATTRIBUTES = { a: ['href', 'title'] };

function sanitizeRichText(value, fieldDef) {
  if (typeof value !== 'string') return value;
  return sanitizeHtml(value, {
    allowedTags: fieldDef.allowedTags || sanitizeHtml.defaults.allowedTags,
    allowedAttributes: ALLOWED_ATTRIBUTES,
  });
}

/**
 * Walk a schema's fields and sanitize every richText value, including
 * richText nested inside list-of-object fields (e.g. accordion items).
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

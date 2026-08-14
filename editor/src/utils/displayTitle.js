// editor/src/utils/displayTitle.js

/**
 * Derive an entry's display label from its own content.
 *
 * Blocks deliberately do NOT store a separate "internal label" field — a name
 * the editor fills in that never reaches the page is duplicated state that
 * drifts from the real content (and, for AI generation, a field with no
 * user-visible effect). Instead a schema points `display.title` at the field(s)
 * that already identify the entry, and we read the label back out of them.
 *
 * `display.title` accepts:
 *   "headline"                    a single field name
 *   ["label", "headline"]         a fallback chain — first non-empty wins
 *   "items.0.heading"             a dotted path into objects / list indices
 *
 * Values are coerced to plain text: `heading` fields are `{ level, text }`
 * objects, and `richText` fields are HTML, so both need unwrapping before they
 * can be shown in a one-line header.
 */

const MAX_LENGTH = 80;
const DEFAULT_PATHS = ['title'];

/** Walk a dotted path ("items.0.heading") through fields. */
function readPath(fields, path) {
  return path
    .split('.')
    .reduce((val, segment) => (val == null ? val : val[segment]), fields);
}

/** Collapse HTML/whitespace into a single readable line. */
function flatten(str) {
  return str
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Coerce one field value to a plain-text label, or '' if it can't be one. */
function toText(value) {
  if (typeof value === 'string') return flatten(value);
  if (typeof value === 'number') return String(value);
  // `heading` fields are { level, text }; `list` fields label off their first item.
  if (Array.isArray(value)) return value.length ? toText(value[0]) : '';
  if (value && typeof value === 'object') return toText(value.text ?? '');
  return '';
}

function truncate(str) {
  return str.length > MAX_LENGTH ? `${str.slice(0, MAX_LENGTH - 1).trimEnd()}…` : str;
}

/**
 * @param {Object} [schema] - The entry's content type schema
 * @param {Object} [fields] - The entry's field values (draft or saved)
 * @returns {string} The display label, or '' when no source field has content
 */
export function getDisplayTitle(schema, fields) {
  if (!fields) return '';
  const configured = schema?.display?.title;
  const paths = Array.isArray(configured)
    ? configured
    : configured
      ? [configured]
      : DEFAULT_PATHS;

  for (const path of paths) {
    const text = toText(readPath(fields, path));
    if (text) return truncate(text);
  }
  return '';
}

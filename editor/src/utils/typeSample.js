// editor/src/utils/typeSample.js
//
// What the form of a content type holds while the type is being edited: sample
// content made from the fields' own names, so that there is something to preview.
// Values are kept by the draft fields' ids, because a key can still change.

/** The server knows this image (models/media.js). It isn't in the library. */
export const SAMPLE_IMAGE = 'sample-image';

const LIST_LENGTH = 3;

const labelOf = ({ key, def }) => def.label || key || 'Untitled field';

const escapeHtml = (text) =>
  text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** Today where the user is, as a date field stores it. */
const today = () => new Date().toLocaleDateString('en-CA');

const clamp = (n, min = -Infinity, max = Infinity) => Math.min(max, Math.max(min, n));

/** The schema of a form for draft fields: { [field id]: def }, also inside lists. */
export function sampleSchema(fields) {
  return Object.fromEntries(
    fields.map((field) => {
      const def = { ...field.def, label: labelOf(field) };
      if (def.type === 'list') def.of = { ...def.of, fields: sampleSchema(field.items) };
      if (def.headingsBelow) {
        def.headingsBelow = fields.find(({ key }) => key === def.headingsBelow)?.id;
      }
      return [field.id, def];
    }),
  );
}

/** What a new block starts with in this field. */
export function emptyValue({ def }) {
  if (def.default === undefined) return '';
  return def.type === 'date' && def.default === 'today' ? today() : def.default;
}

/**
 * Sample content for one field. Its `sample` in the schema goes first, for a field
 * whose name says nothing useful, such as the link of a video. For a list that is
 * one object for each item, with only the fields that need one.
 */
export function sampleValue(field) {
  const { def, items = [] } = field;
  if (def.type === 'list') return sampleItems(def, items);
  if (def.sample !== undefined) return def.sample;
  if (def.default !== undefined) return emptyValue(field);

  const text = labelOf(field).slice(0, def.maxLength);
  switch (def.type) {
    case 'text':
    case 'longText':
      return text;
    case 'richText':
      return `<p>${escapeHtml(text)}</p>`;
    case 'content':
      return [{ text: `<p>${escapeHtml(text)}</p>` }];
    case 'heading':
      return { text, level: def.levels?.[0] || 'h2' };
    case 'url':
      return '/';
    case 'number':
      return clamp(1, def.min, def.max);
    case 'enum':
      return def.required ? (def.values?.[0] ?? '') : '';
    case 'choices':
      return [];
    case 'date':
      return today();
    case 'image':
      return SAMPLE_IMAGE;
    case 'boolean':
      return false;
    case 'table':
      return {
        columns: ['Name', 'Column 2', 'Column 3'].map((heading) => ({ text: heading })),
        rows: ['Row 1', 'Row 2'].map((name) => [name, '1', '2']),
      };
    default:
      return ''; // which page or term to show can't be guessed
  }
}

function sampleItems(def, fields) {
  // Items that only pick something would all be empty.
  if (!fields.some((field) => !['reference', 'terms'].includes(field.def.type))) return [];
  const samples = Array.isArray(def.sample)
    ? def.sample
    : Array.from({ length: clamp(LIST_LENGTH, def.minItems, def.maxItems) }, () => ({}));
  return samples.map((sample) =>
    Object.fromEntries(
      fields.map((field) => [field.id, sample?.[field.key] ?? sampleValue(field)]),
    ),
  );
}

/** Values by id as the fields of a block, by key. Fields without a key are left out. */
export function toBlockFields(fields, values) {
  return Object.fromEntries(
    fields
      .filter(({ id, key }) => key && values[id] !== '' && values[id] !== undefined)
      .map(({ id, key, def, items }) => [
        key,
        def.type === 'list' && Array.isArray(values[id])
          ? values[id].map((item) => toBlockFields(items, item))
          : values[id],
      ]),
  );
}

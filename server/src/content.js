// server/src/content.js
// The rules of a `content` field: text with blocks in between, such as an item of an
// accordion. It is stored inside of the block that has the field, as a list of
//   { text: '<p>...</p>' }            - rich text
//   { type: 'image', fields: {...} }  - a block, which is no entry of its own
// The editor imports this file, so that both always agree.

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const isText = (part) => typeof part.text === 'string' && part.type === undefined;

/** Whether a value has the form above. */
export const isContent = (value) =>
  Array.isArray(value) &&
  value.every(
    (part) => isObject(part) && (isText(part) || (typeof part.type === 'string' && isObject(part.fields))),
  );

/** Whether some fields, or those of the items in a list, have a type that holds more. */
const holdsMore = (fields) =>
  Object.values(fields).some(
    // Terms are only found in the fields of an entry itself (models/terms.js).
    ({ type, of }) => ['composition', 'content', 'terms'].includes(type) || holdsMore(of?.fields || {}),
  );

/** Whether a type can go in a content field: a simple block, without others inside. */
export const canBeInContent = (schema) =>
  schema?.entryType === 'block' &&
  !schema.placement &&
  !schema.ownBackground &&
  !schema.department &&
  !holdsMore(schema.fields);

/**
 * The level of the heading that a content field is below, 1 to 6. `headingsBelow` in its
 * schema names that field, which is one of the same item or block.
 * @param {Object} def      - The content field's definition
 * @param {Object} siblings - The values of the item or block
 * @returns {number|null} null if it isn't below any
 */
export function levelAbove(def, siblings) {
  if (!def.headingsBelow) return null;
  return Number(siblings?.[def.headingsBelow]?.level?.[1]) || 2;
}

const levelOf = (tag) => (/^h[1-6]$/.test(tag) ? Number(tag[1]) : null);

/** The tags that the text can have: of the headings, the first two levels below `above`. */
export function contentTags(def, above) {
  const levels = def.allowedTags.map(levelOf).filter((level) => level > (above ?? 0));
  const offered = above === null ? levels : levels.sort().slice(0, 2);
  return def.allowedTags.filter((tag) => !levelOf(tag) || offered.includes(levelOf(tag)));
}

/** Whether a heading in the text is as large as the one above the field, or larger. */
export const hasLargeHeading = (value, above) =>
  above !== null &&
  value.some(({ text = '' }) =>
    [...text.matchAll(/<h([1-6])[\s>]/g)].some(([, level]) => Number(level) <= above),
  );

/** The content with its headings as far below the one above as before that one changed. */
export function shiftHeadings(value, from, to) {
  if (from === to || !isContent(value)) return value;
  const shift = (_, start, level) =>
    `${start}${Math.min(6, Math.max(to + 1, Math.min(to + 2, Number(level) + to - from)))}`;
  return value.map((part) =>
    isText(part) ? { ...part, text: part.text.replace(/(<\/?h)([1-6])(?=[\s>])/g, shift) } : part,
  );
}

/**
 * Set one field of an item or block. Headings in content below that field go along with it.
 * @param {Object} defs   - Field definitions by name
 * @param {Object} values
 * @returns {Object} the new values
 */
export function withValue(defs, values, name, value) {
  const next = { ...values, [name]: value };
  for (const [key, def] of Object.entries(defs)) {
    if (def.type !== 'content' || def.headingsBelow !== name) continue;
    next[key] = shiftHeadings(values[key], levelAbove(def, values), levelAbove(def, next));
  }
  return next;
}

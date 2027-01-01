// editor/src/components/types/fieldTypes.js

/** Field types a content type can use, in the order the menu shows them. */
export const FIELD_TYPES = {
  text: { name: 'Text', hint: 'One line, such as a name or button label' },
  longText: { name: 'Long text', hint: 'Several lines, no formatting' },
  url: { name: 'Link', hint: 'A page of this site, or an address elsewhere' },
  richText: { name: 'Rich text', hint: 'Formatted text with links and lists' },
  content: { name: 'Content', hint: 'Rich text with images, tables and such in between' },
  heading: { name: 'Heading', hint: 'Text with a heading level' },
  number: { name: 'Number', hint: 'A number, with optional limits' },
  boolean: { name: 'Toggle', hint: 'On or off' },
  enum: { name: 'Choice', hint: 'One option from a fixed list' },
  choices: { name: 'Switches', hint: 'Any number of options from a fixed list' },
  date: { name: 'Date', hint: 'A calendar date' },
  image: { name: 'Image', hint: 'A picture from the media library' },
  reference: { name: 'Reference', hint: 'Link to a page or layout' },
  terms: { name: 'Terms', hint: 'Topics, tags or other terms' },
  table: { name: 'Table', hint: 'Values to compare by row and column' },
  list: { name: 'List', hint: 'Repeating items, each with its own fields' },
};

/** Built-in types also hold blocks, which can't be added by hand. */
export const typeName = (type) =>
  type === 'composition' ? 'Blocks' : FIELD_TYPES[type]?.name || type;

const TEXT_TAGS = ['p', 'br', 'h2', 'h3', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote'];

/** Settings a new field starts with. */
export const NEW_FIELD = {
  richText: { allowedTags: TEXT_TAGS },
  content: { allowedTags: TEXT_TAGS, allowedTypes: ['image'] },
  heading: { levels: ['h2', 'h3'] },
  enum: { values: [''] },
  choices: { values: [''] },
  reference: { to: 'page' },
  terms: { taxonomy: 'topics' },
  list: { of: { type: 'object' } },
};

/** Rich text formatting as one switch each, with the tags it allows. */
export const FORMATTING = [
  { name: 'Headings', tags: ['h2', 'h3'] },
  { name: 'Smaller headings (4 and 5)', tags: ['h4', 'h5'] },
  { name: 'Bold', tags: ['strong'] },
  { name: 'Italic', tags: ['em'] },
  { name: 'Links', tags: ['a'] },
  { name: 'Lists', tags: ['ul', 'ol', 'li'] },
  { name: 'Quotes', tags: ['blockquote'] },
  { name: 'Line breaks', tags: ['br'] },
];

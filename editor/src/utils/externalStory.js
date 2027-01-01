// editor/src/utils/externalStory.js
// Stories whose text is on another site, which someone describes here for lists.

// What lists need, in the order to fill it in
const FIELDS = [
  'externalUrl',
  'parent',
  'publishDate',
  'endDate',
  'summary',
  'image',
  'topics',
  'departments',
  'tags',
];

/**
 * The fields of such a story, described for it.
 * @param {Object}  schema  - Of the type story
 * @param {boolean} [isNew] - It isn't saved yet
 * @returns {[string, Object][]} Names and definitions
 */
export function externalFields(schema, isNew = false) {
  const changes = {
    externalUrl: {
      label: 'Link to the story',
      // Later on, a story can move here.
      required: isNew,
      description: isNew
        ? 'Lists lead straight to it.'
        : 'Lists lead straight to it. Without a link, this becomes a story that you write here.',
    },
    parent: { description: 'The page it is below.' },
    summary: { description: 'For lists.' },
  };
  return FIELDS.filter((name) => schema.fields[name]).map((name) => [
    name,
    { ...schema.fields[name], ...changes[name] },
  ]);
}

/** Whether a link leads to the news site, whose stories are added in a way of their own. */
export const isNewsLink = (url, newsSite) =>
  !!newsSite && URL.canParse(url) && new URL(url).hostname === newsSite;

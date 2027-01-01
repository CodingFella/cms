// server/src/models/entryErrors.js
// Drafts may be saved with errors, but not published. This finds what is in the way.

import { all } from '../db/index.js';
import { headingErrors, headingsOf, mapHeadingLinks, takesHeadings } from '../headings.js';
import { getAllTypes, getTypeById, schemaOf } from '../types/registry.js';
import { validateFields } from '../validation.js';

/** The ids of the blocks in a list of rows. */
const blockIds = (rows) =>
  (Array.isArray(rows) ? rows : []).flatMap(({ row }) => (row || []).map(({ blockId }) => blockId));

/**
 * The links to headings in a list of blocks that lead nowhere, by the id of their block.
 * Also those of blocks that are live already: the heading can have gone since.
 */
function brokenHeadingLinks(ids) {
  const types = getAllTypes().filter(({ schema }) => takesHeadings(schema.fields));
  const find = (condition, values) =>
    all(
      `SELECT id, content_type_id, fields FROM entries
       WHERE id IN (SELECT value FROM json_each(?)) AND deleted_at IS NULL ${condition}`,
      [JSON.stringify(ids), ...values],
    ).map((row) => ({
      id: row.id,
      schema: getTypeById(row.content_type_id)?.schema,
      fields: JSON.parse(row.fields),
    }));

  const errors = new Map();
  if (!types.length) return errors;
  const linking = find(
    'AND content_type_id IN (SELECT value FROM json_each(?))',
    [JSON.stringify(types.map(({ id }) => id))],
  ).filter(({ schema, fields }) => {
    let count = 0;
    mapHeadingLinks(schema.fields, fields, (link) => {
      count++;
      return link;
    });
    return count > 0;
  });
  if (!linking.length) return errors;
  const byId = new Map(find('', []).map((block) => [block.id, block]));
  const headings = headingsOf(ids.map((id) => byId.get(id)).filter(Boolean), schemaOf);
  for (const { id, schema, fields } of linking) errors.set(id, headingErrors(schema, fields, headings));
  return errors;
}

/**
 * What must be corrected before a page, link or layout can be published.
 *
 * Of its blocks, only those that publishing would change count: a stricter schema
 * must not stand in the way of what is live already. Neither must blocks that were
 * removed, or are in a sidebar that is turned off, because nobody can correct them.
 *
 * @param {import('./entries.js').Entry} entry
 * @returns {{ fields: Object.<string, string>, counts: Object.<string, number> }}
 *   `fields`: messages about its own fields. `counts`: how many errors there are in its
 *   own fields (`details`) and in the blocks of each list, such as `body`. Lists
 *   without errors are left out.
 */
export function findErrors(entry) {
  const schema = getTypeById(entry.content_type_id)?.schema;
  if (!schema) return { fields: {}, counts: {} };

  const counts = {};
  const add = (place, errors) => {
    const count = Object.keys(errors).length;
    if (count) counts[place] = (counts[place] || 0) + count;
  };

  const { errors: fields } = validateFields(schema, entry.fields, schemaOf);
  add('details', fields);

  for (const [name, { type }] of Object.entries(schema.fields)) {
    if (type !== 'composition') continue;
    if (name === 'sidebar' && entry.fields.sidebarType === 'none') continue;
    const ids = blockIds(entry.fields[name]);
    const broken = brokenHeadingLinks(ids);
    const blocks = all(
      `SELECT id, content_type_id, fields FROM entries
       WHERE id IN (SELECT value FROM json_each(?)) AND status = 'pending' AND deleted_at IS NULL`,
      [JSON.stringify(ids)],
    );
    for (const block of blocks) {
      const blockSchema = getTypeById(block.content_type_id)?.schema;
      if (!blockSchema) continue;
      const { errors } = validateFields(blockSchema, JSON.parse(block.fields), schemaOf);
      add(name, { ...errors, ...broken.get(block.id) });
      broken.delete(block.id);
    }
    for (const errors of broken.values()) add(name, errors);
  }
  return { fields, counts };
}

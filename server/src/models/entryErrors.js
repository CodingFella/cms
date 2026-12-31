// server/src/models/entryErrors.js
// Drafts may be saved with errors, but not published. This finds what is in the way.

import { all } from '../db/index.js';
import { getTypeById, schemaOf } from '../types/registry.js';
import { validateFields } from '../validation.js';

/** The ids of the blocks in a list of rows. */
const blockIds = (rows) =>
  (Array.isArray(rows) ? rows : []).flatMap(({ row }) => (row || []).map(({ blockId }) => blockId));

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
    const blocks = all(
      `SELECT content_type_id, fields FROM entries
       WHERE id IN (SELECT value FROM json_each(?)) AND status = 'pending' AND deleted_at IS NULL`,
      [JSON.stringify(blockIds(entry.fields[name]))],
    );
    for (const block of blocks) {
      const blockSchema = getTypeById(block.content_type_id)?.schema;
      if (blockSchema) add(name, validateFields(blockSchema, JSON.parse(block.fields), schemaOf).errors);
    }
  }
  return { fields, counts };
}

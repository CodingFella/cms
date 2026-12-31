// editor/src/utils/validate.js
// The server's own rules, so that both always agree on what is an error.

import { validateFields } from '../../../server/src/validation.js';

/** Values the server gives a new entry (`defaultFields` in models/entries.js). */
export const defaultsOf = (schema) =>
  Object.fromEntries(
    Object.entries(schema.fields)
      .filter(([, field]) => field.default !== undefined)
      .map(([name, field]) => [
        name,
        field.type === 'date' && field.default === 'today'
          ? new Date().toISOString().slice(0, 10)
          : field.default,
      ]),
  );

/**
 * What must be corrected before an entry can be published.
 *
 * @param {Object}  [schema]
 * @param {Object}  fields
 * @param {Object}  types   - Content types by id or name, for blocks inside of a field
 * @param {boolean} [isNew] - It isn't saved yet, so it has no defaults either
 * @returns {Object.<string, string>} Messages by field name or dotted path
 */
export function findErrors(schema, fields, types, isNew = false) {
  if (!schema) return {};
  const schemaOf = (name) => Object.values(types).find((type) => type.name === name)?.schema;
  const values = isNew ? { ...defaultsOf(schema), ...fields } : fields;
  return validateFields(schema, values, schemaOf).errors;
}

/** Whether publishing would make an entry's fields live, so that errors in them matter. */
export const isDraft = (entry) => entry?.status !== 'approved';

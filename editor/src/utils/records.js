// editor/src/utils/records.js

/**
 * Whether a record has no page of its own, and only shows in lists: a person without one,
 * or any entry of a type with `"listOnly": true`, such as a program. Mirrors
 * `hasOwnPage` on the server.
 * @param {Object} schema
 * @param {Object} fields - With the unsaved ones over them
 */
export const inListsOnly = (schema, fields) =>
  !!schema?.listOnly || (!!schema?.fields.hasPage && fields?.hasPage === false);

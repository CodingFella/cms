// editor/src/utils/records.js

/**
 * Whether a story or person has no page of its own, and only shows in lists. Mirrors
 * `hasOwnPage` on the server.
 * @param {Object} schema
 * @param {Object} fields - With the unsaved ones over them
 */
export const inListsOnly = (schema, fields) =>
  !!schema?.fields.hasPage && fields?.hasPage === false;

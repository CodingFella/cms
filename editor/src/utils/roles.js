// editor/src/utils/roles.js

/**
 * Roles that can approve and delete pages, links and layouts, and reorder the
 * page tree. Mirrors APPROVER_ROLES in server/src/api/editor.js.
 */
export const APPROVER_ROLES = ['admin', 'developer', 'editor'];

/**
 * Whether someone can delete a page, record or layout. Who can edit can also delete a
 * story of the news site that was never published, such as after picking the wrong one.
 * Mirrors the delete route in server/src/api/editor.js.
 */
export const canDelete = (user, entry) =>
  APPROVER_ROLES.includes(user?.role) ||
  (user?.role === 'contributor' && !!entry?.from_news && !entry.approved_revision_id);

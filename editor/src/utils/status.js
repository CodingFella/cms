// editor/src/utils/status.js

/**
 * Status of a page or layout as a whole: P / M / U / D. Blocks have none of
 * their own, since approving a page or layout publishes everything in it.
 *
 *   - D (Deleted)     - deleted_at is set.
 *   - U (Unpublished) - never approved.
 *   - M (Modified)    - live, but it or one of its blocks has newer edits. The
 *                       public site still shows the approved version.
 *   - P (Published)   - live, with nothing newer waiting.
 *
 * @param {Object} entry - Page or layout, with approved_revision_id,
 *   unpublished_changes (worked out by the server) and deleted_at
 */
export function getDisplayStatus(entry) {
  if (entry.deleted_at) {
    return { letter: 'D', label: 'Deleted', text: 'text-danger-ink', bg: 'bg-danger' };
  }
  if (!entry.approved_revision_id) {
    return { letter: 'U', label: 'Unpublished', text: 'text-ink-muted', bg: 'bg-ink-faint' };
  }
  if (entry.unpublished_changes) {
    return { letter: 'M', label: 'Modified', text: 'text-warning', bg: 'bg-warning' };
  }
  return { letter: 'P', label: 'Published', text: 'text-ink', bg: 'bg-ink' };
}

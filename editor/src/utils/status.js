// editor/src/utils/status.js

import { formatDay } from '@/utils/time';

/**
 * Status of a page or layout as a whole: P / S / M / U / D. Blocks have none of
 * their own, since approving a page or layout publishes everything in it.
 *
 *   - D (Deleted)     - deleted_at is set.
 *   - U (Unpublished) - never approved.
 *   - M (Modified)    - live, but it or one of its blocks has newer edits. The
 *                       public site still shows the approved version.
 *   - S (Scheduled)   - a story that is approved, but whose publish date is to come.
 *   - P (Published)   - live, with nothing newer waiting.
 *
 * Errors that stand in the way of publishing turn U and M red, and are counted in the
 * label, because color alone would say too little.
 *
 * @param {Object} entry - Page or layout, with approved_revision_id,
 *   unpublished_changes and error_counts (worked out by the server) and deleted_at
 */
export function getDisplayStatus(entry) {
  if (entry.deleted_at) {
    return { letter: 'D', label: 'Deleted', text: 'text-danger-ink', bg: 'bg-danger' };
  }
  if (!entry.approved_revision_id) {
    return withErrors(entry, {
      letter: 'U',
      label: 'Unpublished',
      text: 'text-ink-muted',
      bg: 'bg-ink-faint',
    });
  }
  if (entry.unpublished_changes) {
    return withErrors(entry, {
      letter: 'M',
      label: 'Modified',
      text: 'text-warning',
      bg: 'bg-warning',
    });
  }
  if (entry.scheduled_for) {
    const label = `Scheduled for ${formatDay(entry.scheduled_for)}`;
    return { letter: 'S', label, text: 'text-ink', bg: 'bg-sky' };
  }
  return { letter: 'P', label: 'Published', text: 'text-ink', bg: 'bg-ink' };
}

/** "1 error", "2 errors" */
export const countErrors = (count) => `${count} error${count === 1 ? '' : 's'}`;

function withErrors({ error_counts: counts }, status) {
  const total = Object.values(counts || {}).reduce((sum, count) => sum + count, 0);
  if (!total) return status;
  return {
    ...status,
    label: `${status.label}, ${countErrors(total)}`,
    text: 'text-danger-ink',
    bg: 'bg-danger',
  };
}

/** An entry of the navigation, with the errors that show on its screen while it is open. */
export const withOpenErrors = (entry, open) =>
  open?.id === entry.id ? { ...entry, error_counts: open.counts } : entry;

/** Whether publishing would change anything. */
export const canPublish = (entry) => !entry.approved_revision_id || !!entry.unpublished_changes;

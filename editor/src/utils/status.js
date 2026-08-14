// editor/src/utils/status.js

/**
 * Derive an entry's display status: P / M / U / D.
 *
 * The distinction relies on the relationship between the entry's status,
 * its approved revision, and its latest revision:
 *
 *   - D (Deleted)     — deleted_at is set.
 *   - P (Published)   — approved, and the approved revision IS the latest
 *                       (nothing newer pending).
 *   - M (Modified)    — a previously approved revision is still live, but newer
 *                       edits exist (either status flipped to pending on save,
 *                       or approved with a newer revision). The public site
 *                       still shows the approved version.
 *   - U (Unpublished) — never approved (no approved revision to fall back on).
 *
 * Tolerates a missing entry: a composition block whose entry hasn't been
 * fetched yet (or failed to) is reported as Unknown rather than throwing.
 * `useCompositionBlocks` exposes those as `{ entry: undefined }` / `null`, and
 * not every caller gates on its `loading` flag.
 *
 * @param {Object} [entry] - Entry with status, approved_revision_id, latest_revision_id, deleted_at
 */
export function getDisplayStatus(entry) {
  if (!entry) {
    return { letter: '?', label: 'Unknown', text: 'text-gray-400', bg: 'bg-gray-400' };
  }

  if (entry.deleted_at) {
    return { letter: 'D', label: 'Deleted', text: 'text-gray-600', bg: 'bg-gray-600' };
  }

  // Published: approved and the approved revision is the latest one.
  if (
    entry.status === 'approved' &&
    entry.approved_revision_id === entry.latest_revision_id
  ) {
    return { letter: 'P', label: 'Published', text: 'text-palm', bg: 'bg-palm' };
  }

  // Modified: there's a live approved revision, but the latest differs.
  // Covers "edited after publishing" (status now pending, approved_revision_id still set).
  if (entry.approved_revision_id) {
    return { letter: 'M', label: 'Modified', text: 'text-sunrise-dark', bg: 'bg-sunrise-dark' };
  }

  // Unpublished: never had an approved revision.
  return { letter: 'U', label: 'Unpublished', text: 'text-gray-600', bg: 'bg-gray-600' };
}

/**
 * Whether an entry needs approval (anything but Published). An entry that
 * isn't loaded yet needs nothing — don't offer to approve an unknown.
 * @param {Object} [entry]
 * @returns {boolean}
 */
export function needsApproval(entry) {
  if (!entry) return false;
  return getDisplayStatus(entry).letter !== 'P';
}
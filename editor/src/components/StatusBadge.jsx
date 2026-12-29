// editor/src/components/StatusBadge.jsx

import { getDisplayStatus } from '@/utils/status';

/**
 * StatusBadge - colored dot and status word (Published, Modified, ...).
 *
 * @param {Object} entry - A page or layout; blocks have no status of their own
 */
export default function StatusBadge({ entry }) {
  const status = getDisplayStatus(entry);
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${status.text}`}>
      <span className={`size-1.5 rounded-full ${status.bg}`} aria-hidden="true" />
      {status.label}
    </span>
  );
}

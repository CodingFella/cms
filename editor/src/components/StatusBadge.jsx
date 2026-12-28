// editor/src/components/StatusBadge.jsx

import { getDisplayStatus } from '@/utils/status';

/**
 * StatusBadge - colored dot and status word (Published, Modified, ...).
 *
 * @param {Object} [entry]  - The entry to derive the status from
 * @param {Object} [status] - An already derived status; wins over `entry`
 */
export default function StatusBadge({ entry, status = getDisplayStatus(entry) }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${status.text}`}>
      <span className={`size-1.5 rounded-full ${status.bg}`} aria-hidden="true" />
      {status.label}
    </span>
  );
}

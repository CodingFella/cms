// editor/src/components/ApprovalBar.jsx

import { useState, useEffect } from 'react';
import { formatTimeAgo } from '@/utils/time';

/**
 * ApprovalBar — sticky bar at the bottom of the editor with an Approve action.
 *
 * Approve is enabled when anything on the page (the page or any block) is not
 * yet Published. Clicking it approves the page, which cascades on the server
 * to all pending child blocks.
 *
 * @param {boolean}  canApprove  - True if anything needs approval
 * @param {Function} onApprove   - Click handler
 * @param {boolean}  approving   - True while the request is in flight
 * @param {string}   [lastSavedAt] - ISO timestamp of the most recent save
 *   (page or any block); drives the "Last edit saved …" indicator.
 * @param {boolean}  [showApprove=true] - False for roles that can't approve
 *   (contributor/viewer); hides the button but keeps the status text.
 */
export default function ApprovalBar({ canApprove, onApprove, approving, lastSavedAt, showApprove = true }) {
  // Tick so the relative "… min ago" label stays current between saves.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const savedLabel = lastSavedAt
    ? ` Last edit saved ${formatTimeAgo(lastSavedAt, now)}.`
    : '';

  return (
    <div
      className="sticky bottom-0 flex items-center justify-end gap-4 px-8 border-t border-gray-200 bg-white shrink-0"
      style={{ height: 64 }}
    >
      <span className="text-sm text-gray-500">
        {canApprove ? `Pending changes.${savedLabel}` : 'All changes published'}
      </span>

      {showApprove && <button
        onClick={onApprove}
        disabled={!canApprove || approving}
        className={`px-5 py-2 rounded-full text-sm font-medium
          ${canApprove && !approving
            ? 'bg-palm text-white cursor-pointer hover:opacity-90'
            : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
      >
        {approving ? 'Approving...' : 'Approve'}
      </button>}
    </div>
  );
}
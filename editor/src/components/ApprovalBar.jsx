// editor/src/components/ApprovalBar.jsx

/**
 * ApprovalBar — sticky bar at the bottom of the editor with an Approve action.
 *
 * Approve is enabled when anything on the page (the page or any block) is not
 * yet Published. Clicking it approves the page, which cascades on the server
 * to all pending child blocks.
 *
 * @param {boolean}  canApprove - True if anything needs approval
 * @param {Function} onApprove  - Click handler
 * @param {boolean}  approving  - True while the request is in flight
 */
export default function ApprovalBar({ canApprove, onApprove, approving }) {
  return (
    <div
      className="sticky bottom-0 flex items-center justify-end gap-4 px-8 border-t border-gray-200 bg-white shrink-0"
      style={{ height: 64 }}
    >
      <span className="text-sm text-gray-500">
        {canApprove ? 'Pending changes' : 'All changes published'}
      </span>

      <button
        onClick={onApprove}
        disabled={!canApprove || approving}
        className={`px-5 py-2 rounded-full text-sm font-medium
          ${canApprove && !approving
            ? 'bg-palm text-white cursor-pointer hover:opacity-90'
            : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
      >
        {approving ? 'Approving...' : 'Approve'}
      </button>
    </div>
  );
}
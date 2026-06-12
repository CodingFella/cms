// editor/src/components/PageHeader.jsx

import StatusBadge from '@/components/StatusBadge';
import { TrashIcon, MoreIcon } from '@/components/icons';

/**
 * PageHeader — the title bar for a page: title, status badge, and actions.
 *
 * @param {Object}   entry     - The page entry (for title + status)
 * @param {Function} onDelete  - Delete handler (omit to hide the trash button)
 */
export default function PageHeader({ entry, onDelete }) {
  return (
    <div className="px-8 py-6">
      <div className="flex items-center gap-4">
        {/* Title + status */}
        <div className="flex items-center flex-1 min-w-0 gap-3 mb-2">
          <h1 className="font-medium leading-[1.1] truncate" style={{ fontSize: 36 }}>
            {entry.fields?.title}
          </h1>
          <StatusBadge entry={entry} size="lg" />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0 text-gray-600">
          {onDelete && (
            <button
              onClick={onDelete}
              className="group w-8 h-8 rounded-full cursor-pointer hover:bg-brand-red/10"
              aria-label="Delete page"
            >
              <TrashIcon className="w-5 h-5 mx-auto my-auto group-hover:text-brand-red" />
            </button>
          )}
          <button
            className="group w-8 h-8 rounded-full cursor-pointer hover:bg-gray-200"
            aria-label="More options"
          >
            <MoreIcon className="w-5 h-1.5 mx-auto my-auto group-hover:text-gray-900" />
          </button>
        </div>
      </div>

      {/* Path */}
      <p className="text-sm text-gray-500">{entry.path}</p>
    </div>
  );
}
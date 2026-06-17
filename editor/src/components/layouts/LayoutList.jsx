// editor/src/components/layouts/LayoutList.jsx

import StatusBadge from '@/components/StatusBadge';

/**
 * LayoutList — a flat list of layouts with default markers.
 *
 * @param {Array}    layouts    - Layout entries
 * @param {string}   selectedId - Currently open layout's ID
 * @param {Function} onSelect   - (layout) => void
 * @param {Function} onCreate   - () => void, create a new layout
 */
export default function LayoutList({ layouts, selectedId, onSelect, onCreate }) {
  return (
    <div
      className="flex flex-col shrink-0 border-r border-gray-200 h-full overflow-y-auto"
      style={{ width: 280 }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <span className="text-sm font-semibold text-gray-700">Layouts</span>
        <button
          onClick={onCreate}
          className="text-sm font-medium text-bronco-red hover:underline cursor-pointer"
        >
          + New
        </button>
      </div>

      {layouts.length === 0 ? (
        <p className="px-4 py-6 text-sm text-gray-400">No layouts yet.</p>
      ) : (
        layouts.map((layout) => {
          const isSelected = layout.id === selectedId;
          return (
            <button
              key={layout.id}
              onClick={() => onSelect(layout)}
              className={`flex items-center gap-2 px-4 py-3 text-left border-b border-gray-200
                ${isSelected ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
            >
              <span className="flex-1 min-w-0 truncate font-medium">
                {layout.fields?.name || 'Untitled layout'}
              </span>

              {layout.fields?.isDefault && (
                <span className="shrink-0 text-xs px-1.5 py-0.5 rounded bg-palm/10 text-palm font-medium">
                  default
                </span>
              )}

              <StatusBadge entry={layout} />
            </button>
          );
        })
      )}
    </div>
  );
}
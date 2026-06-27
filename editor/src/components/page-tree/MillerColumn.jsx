// editor/src/components/page-tree/MillerColumn.jsx

import { ChevronRight } from '@/components/icons';
import MillerItem from './MillerItem';

export default function MillerColumn({
  items,
  header,
  selectedId,
  onItemClick,
  onBack,
}) {
  return (
    <div
      className="flex flex-col shrink-0 border-r border-gray-200 h-full bg-gray-100"
      style={{ width: 200 }}
    >
      {/* Header: current level + back arrow (root level has neither button) */}
      <div
        className="flex items-center gap-2 px-4 border-b border-gray-200 shrink-0"
        style={{ height: 64 }}
      >
        {header ? (
          <>
            <button
              onClick={onBack}
              className="shrink-0 p-1 -ml-1 rounded hover:bg-gray-200 cursor-pointer"
              aria-label="Back"
            >
              <ChevronRight className="w-1.5 h-2.5 text-gray-700 rotate-180" />
            </button>
            <span className="truncate font-semibold text-gray-900">
              {header.fields?.title || header.title}
            </span>
          </>
        ) : (
          <span className="font-semibold text-gray-900">Pages</span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {items.map((page) => (
          <MillerItem
            key={page.id}
            page={page}
            isSelected={page.id === selectedId}
            onClick={onItemClick}
          />
        ))}
      </div>
    </div>
  );
}

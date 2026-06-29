// editor/src/components/page-tree/MillerColumn.jsx

import { ChevronRight } from '@/components/icons';
import MillerItem from './MillerItem';

export default function MillerColumn({
  items,
  header,
  parent,
  selectedId,
  onItemClick,
  onBack,
}) {
  return (
    <div
      className="flex flex-col shrink-0 border-r border-gray-200 h-full bg-gray-100"
      style={{ width: 200 }}
    >
      {/* Header: parent link on top, current section title in bold below */}
      <div
        className="flex flex-col justify-center px-4 border-b border-gray-200 shrink-0"
        style={{ height: 64 }}
      >
        {header ? (
          <>
            <button
              onClick={onBack}
              className="flex items-center gap-1 text-bronco-red hover:underline cursor-pointer self-start"
            >
              <ChevronRight className="w-1.5 h-2.5 rotate-180" />
              <span className="truncate">{parent?.fields.title || 'Home'}</span>
            </button>
          </>
        ) : (
          <span className="truncate font-bold text-gray-900">Home</span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">


        {header && <div className="flex items-center text-left font-bold mx-4 my-4 pb-2.5 pt-8 border-b border-fog-dark">
            {header?.fields.title}
        </div>}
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

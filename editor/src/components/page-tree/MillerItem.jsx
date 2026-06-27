// editor/src/components/page-tree/MillerItem.jsx

import { ChevronRight } from '@/components/icons';

export default function MillerItem({ page, isSelected, isExpanded = false, onClick }) {
  const hasChildren = page.children?.length > 0;
  const isHighlighted = isSelected || isExpanded;

  return (
    <button
      onClick={() => onClick(page)}
      className={`w-full flex items-center text-left
        ${isHighlighted ? 'bg-gray-200 hover:bg-gray-300' : 'hover:bg-gray-200'} cursor-pointer `}
    >
      <div className="flex-1 flex items-center px-4 py-2.5 min-w-0">
        <span
          className={`truncate leading-[1.1] ${isSelected ? 'font-semibold' : 'font-medium'}`}
        >
          {page.fields?.title || page.title}
        </span>
      </div>
      {hasChildren && (
        <div className="flex items-center px-3 py-2.5 shrink-0">
          <ChevronRight className={`w-1.5 h-2.5 ${isExpanded ? 'text-gray-800' : 'text-gray-500'}`} />
        </div>
      )}
    </button>
  );
}
// editor/src/components/page-tree/Breadcrumb.jsx

import { ChevronRight } from '@/components/icons';

function getAncestors(page, pageMap) {
  const path = [];
  let current = page;
  while (current) {
    path.unshift(current);
    current = current.parent_id ? pageMap[current.parent_id] : null;
  }
  return path;
}

export default function Breadcrumb({ selectedPage, pageMap, onNavigate, onRootClick }) {
  const path = selectedPage ? getAncestors(selectedPage, pageMap) : [];

  return (
    <div className="flex items-center gap-1.5 px-4 border-b border-gray-200 text-sm shrink-0 w-full" style={{ height: 64 }}>
      <button
        onClick={onRootClick}
        className={`font-medium whitespace-nowrap ${
          path.length === 0
            ? 'text-gray-900 font-semibold'
            : 'text-bronco-red hover:underline'
        }`}
      >
        Home
      </button>

      {path.map((page, i) => {
        const isLast = i === path.length - 1;
        return (
          <span key={page.id} className="flex items-center gap-1.5">
            <ChevronRight className="w-1.5 h-2.5 text-gray-500" />
            {isLast ? (
              <span className="font-semibold whitespace-nowrap text-gray-900">
                {page.fields?.title}
              </span>
            ) : (
              <button
                onClick={() => onNavigate(page)}
                className="font-medium text-bronco-red hover:underline whitespace-nowrap"
              >
                {page.fields?.title}
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}
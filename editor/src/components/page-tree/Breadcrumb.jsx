// editor/src/components/page-tree/Breadcrumb.jsx

import { ChevronRight, EyeIcon } from '@/components/icons';

/**
 * Walk up the tree from a page to root, return array from root down.
 */
function getAncestors(page, pageMap) {
  const path = [];
  let current = page;
  while (current) {
    path.unshift(current);
    current = current.parent_id ? pageMap[current.parent_id] : null;
  }
  return path;
}

export default function Breadcrumb({
  selectedPage,
  pageMap,
  onNavigate,
  onRootClick,
}) {
  const path = selectedPage ? getAncestors(selectedPage, pageMap) : [];

  function handlePreview() {
    if (!selectedPage) return;
    window.open(`/preview/page/${selectedPage.id}`, '_blank', 'noopener');
  }

  return (
    <div
      className="flex items-center px-4 border-b border-gray-200 text-sm shrink-0 w-full"
      style={{ height: 64 }}
    >
      {/* Breadcrumb trail */}
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <button
          onClick={onRootClick}
          className={`font-medium whitespace-nowrap ${
            path.length === 0
              ? 'text-gray-900 font-semibold'
              : 'text-bronco-red hover:underline cursor-pointer'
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
                  className="font-medium text-bronco-red cursor-pointer hover:underline whitespace-nowrap"
                >
                  {page.fields?.title}
                </button>
              )}
            </span>
          );
        })}
      </div>

      {/* Preview button — only when a page is selected */}
      {selectedPage && (
        <button
          onClick={handlePreview}
          className="flex flex-row justify-center items-center px-4 gap-1 h-11 bg-gray-200 rounded shrink-0 cursor-pointer hover:underline hover:bg-gray-300"
        >
          <EyeIcon className="w-4 h-4" />
          Preview
        </button>
      )}
    </div>
  );
}

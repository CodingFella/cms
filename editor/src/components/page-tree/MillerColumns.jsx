// editor/src/components/page-tree/MillerColumns.jsx

import MillerItem from './MillerItem';

export default function MillerColumns({
  leftItems,
  rightItems,
  selectedLeft,
  selectedRight,
  onLeftClick,
  onRightClick,
}) {
  const showRight = rightItems.length > 0;

  return (
    <div
      className="flex shrink-0 border-r border-gray-200 h-full"
      style={{ width: showRight ? 400 : 200 }}
    >
      <div
        className={`overflow-y-auto ${showRight ? 'border-r border-gray-200' : ''}`}
        style={{ width: 200, minWidth: 200 }}
      >
        {leftItems.map((page) => (
          <MillerItem
            key={page.id}
            page={page}
            isSelected={selectedLeft?.id === page.id && !selectedRight}
            isExpanded={selectedLeft?.id === page.id && showRight}
            onClick={onLeftClick}
          />
        ))}
      </div>

      {showRight && (
        <div
          className="overflow-y-auto"
          style={{ width: 200, minWidth: 200 }}
        >
          {rightItems.map((page) => (
            <MillerItem
              key={page.id}
              page={page}
              isSelected={selectedRight?.id === page.id}
              isExpanded={false}
              onClick={onRightClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}
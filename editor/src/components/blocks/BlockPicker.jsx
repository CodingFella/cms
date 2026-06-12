// editor/src/components/blocks/BlockPicker.jsx

/**
 * BlockPicker — modal listing the block types allowed in a composition.
 *
 * @param {string[]} allowedTypes - Type names permitted (from schema body.allowedTypes)
 * @param {Object}   byName       - Content type lookup by name (from useContentTypes)
 * @param {Function} onSelect     - (typeName) => void, called when a type is picked
 * @param {Function} onClose      - Close the picker without selecting
 */
export default function BlockPicker({ allowedTypes, byName, onSelect, onClose }) {
  // Resolve each allowed type name to its full content type (for label + description)
  const options = allowedTypes
    .map((name) => byName[name])
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold">Add a block</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none cursor-pointer"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Type list */}
        <div className="p-2">
          {options.length === 0 ? (
            <p className="px-4 py-6 text-center text-gray-400 text-sm">
              No block types available for this composition.
            </p>
          ) : (
            options.map((type) => (
              <button
                key={type.name}
                onClick={() => onSelect(type.name)}
                className="w-full flex flex-col items-start gap-1 px-4 py-3 rounded text-left hover:bg-gray-100 cursor-pointer"
              >
                <span className="font-medium">
                  {type.schema?.label || type.name}
                </span>
                {type.schema?.description && (
                  <span className="text-sm text-gray-500">
                    {type.schema.description}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
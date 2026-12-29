// editor/src/components/blocks/BlockPicker.jsx

import BlockThumbnail from '@/components/blocks/BlockThumbnail';
import Drawer from '@/components/Drawer';

/**
 * BlockPicker - drawer of the block types allowed in a composition.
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
    <Drawer title="Add a block" onClose={onClose}>
      {options.length === 0 ? (
        <p className="text-ink-muted">
          No block types available for this composition.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {options.map((type) => (
            <button
              key={type.name}
              type="button"
              onClick={() => onSelect(type.name)}
              className="flex flex-col rounded border border-line-strong p-2.5 text-left shadow-md shadow-black/5 transition-colors hover:border-ink-faint"
            >
              <div className="w-full">
                <BlockThumbnail schema={type.schema} />
              </div>
              <span className="px-1.5 pb-0.5 pt-3 font-semibold">
                {type.schema?.label || type.name}
              </span>
              {type.schema?.description && (
                <span className="px-1.5 pb-1.5 text-xs text-ink-muted">
                  {type.schema.description}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </Drawer>
  );
}

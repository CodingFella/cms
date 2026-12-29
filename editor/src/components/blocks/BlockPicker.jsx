// editor/src/components/blocks/BlockPicker.jsx

import { createPortal } from 'react-dom';
import BlockThumbnail from '@/components/blocks/BlockThumbnail';
import { CloseIcon } from '@/components/icons';
import { useModalFocus } from '@/hooks/useModalFocus';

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

  const modal = useModalFocus(onClose);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex bg-white/75 pl-6 backdrop-blur-sm md:pl-30"
      onClick={onClose}
    >
      <div
        {...modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="block-picker-title"
        onClick={(e) => e.stopPropagation()}
        className="flex-1 animate-drawer-in overflow-y-auto border-l border-line bg-white px-15 pb-15 pt-12.5 shadow-2xl outline-none"
      >
        <div className="mb-7.5 flex items-center justify-between">
          <h2 id="block-picker-title" className="text-[26px] font-medium leading-8">
            Add a block
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center text-ink-muted hover:text-ink"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>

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
      </div>
    </div>,
    document.body,
  );
}

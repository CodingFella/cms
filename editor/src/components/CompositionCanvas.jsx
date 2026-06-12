// editor/src/components/CompositionCanvas.jsx

import { useState } from 'react';
import { useLayout } from '@/hooks/useLayout';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useAddBlock } from '@/hooks/useAddBlock';
import EntryCard from '@/components/blocks/EntryCard';
import BlockPicker from '@/components/blocks/BlockPicker';

/**
 * CompositionCanvas — renders a page's full composition.
 *
 * Blocks are owned by the parent (PageEditor) so the approval bar can read
 * their status; this component receives them as props.
 *
 * @param {Object}   page         - The page entry
 * @param {Array}    blocks       - Resolved body blocks [{ id, span, entry }]
 * @param {boolean}  blocksLoading
 * @param {Function} onPageSaved  - (updatedPage) => void
 * @param {Function} onBlockSaved - (blockId, updatedEntry) => void
 */
export default function CompositionCanvas({
  page,
  blocks,
  blocksLoading,
  onPageSaved,
  onBlockSaved,
}) {
  const { byId, byName, loading: typesLoading } = useContentTypes();
  const { beforeSlot, afterSlot, loading: layoutLoading } = useLayout(page, byId);
  const { addBlock, adding } = useAddBlock(page, onPageSaved);

  const [pickerOpen, setPickerOpen] = useState(false);

  const pageSchema = byId[page.content_type_id]?.schema;
  const allowedTypes = pageSchema?.fields?.body?.allowedTypes || [];

  async function handleSelectType(typeName) {
    setPickerOpen(false);
    await addBlock(typeName);
  }

  if (blocksLoading || typesLoading || layoutLoading) {
    return <p className="text-gray-400">Loading blocks...</p>;
  }

  // Layout block card (read-marked with the layout icon)
  function renderLayoutBlock(block) {
    const schema = byId[block.entry.content_type_id]?.schema;
    return (
      <EntryCard
        key={block.id}
        entry={block.entry}
        schema={schema}
        name={schema?.label || 'Block'}
        saveType="block"
        isPartOfLayout
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Page's own fields */}
      {pageSchema && (
        <EntryCard
          entry={page}
          schema={pageSchema}
          name="Page"
          saveType="page"
          excludeFields={['body', 'parent']}
          onSaved={(id, updated) => onPageSaved?.(updated)}
        />
      )}

      {/* Layout blocks before the slot (e.g. Header) */}
      {beforeSlot.map(renderLayoutBlock)}

      {/* Page's own body blocks */}
      {blocks.map((block) => (
        <EntryCard
          key={block.id}
          entry={block.entry}
          schema={byId[block.entry.content_type_id]?.schema}
          name={byId[block.entry.content_type_id]?.schema?.label || 'Block'}
          saveType="block"
          defaultExpanded
          onSaved={(blockId, updated) => onBlockSaved?.(blockId, updated)}
        />
      ))}

      {/* Add block (page body only) */}
      <button
        onClick={() => setPickerOpen(true)}
        disabled={adding}
        className="w-full py-3 rounded border border-gray-400 text-xl font-medium text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
      >
        {adding ? 'Adding...' : '+ Add Block'}
      </button>

      {/* Layout blocks after the slot (e.g. Footer) */}
      {afterSlot.map(renderLayoutBlock)}

      {/* Block picker modal */}
      {pickerOpen && (
        <BlockPicker
          allowedTypes={allowedTypes}
          byName={byName}
          onSelect={handleSelectType}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
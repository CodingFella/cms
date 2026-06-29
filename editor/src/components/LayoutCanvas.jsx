// editor/src/components/LayoutCanvas.jsx

import { useState } from 'react';
import { useAddBlock } from '@/hooks/useAddBlock';
import EntryCard from '@/components/blocks/EntryCard';
import BlockPicker from '@/components/blocks/BlockPicker';

/**
 * LayoutCanvas — renders a layout's own composition, split around the slot
 * marker that shows where page content inserts.
 *
 * Props: layout, blocks [{ id, span, entry }], blocksLoading, schema (the
 * layout's content-type schema), byId, byName, onBlockSaved(id, entry),
 * onLayoutSaved(layout).
 */
export default function LayoutCanvas({
  layout,
  blocks,
  blocksLoading,
  schema,
  byId,
  byName,
  onBlockSaved,
  onLayoutSaved,
}) {
  const { addBlock, adding } = useAddBlock(layout, {
    type: 'layout',
    field: 'composition',
    onSaved: onLayoutSaved,
  });
  const [pickerOpen, setPickerOpen] = useState(false);

  const slotPosition =
    schema?.fields?.composition?.slotPosition ?? blocks.length;
  const allowedTypes = schema?.fields?.composition?.allowedTypes || [];

  // Split blocks around the slot for the "page content" marker
  const beforeSlot = blocks.slice(0, slotPosition);
  const afterSlot = blocks.slice(slotPosition);

  async function handleSelectType(typeName) {
    setPickerOpen(false);
    await addBlock(typeName);
  }

  function renderBlock(block) {
    const blockSchema = byId[block.entry.content_type_id]?.schema;
    return (
      <EntryCard
        key={block.id}
        entry={block.entry}
        schema={blockSchema}
        name={blockSchema?.label || 'Block'}
        saveType="block"
        defaultExpanded
        onSaved={(blockId, updated) => onBlockSaved?.(blockId, updated)}
      />
    );
  }

  if (blocksLoading) {
    return <p className="text-gray-400">Loading blocks...</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {beforeSlot.map(renderBlock)}

      {/* Slot marker — where page content inserts */}
      <div className="rounded border-2 border-dashed border-palm/40 bg-palm/5 py-6 text-center text-sm font-medium text-palm">
        Page content appears here
      </div>

      {afterSlot.map(renderBlock)}

      <button
        onClick={() => setPickerOpen(true)}
        disabled={adding}
        className="w-full py-3 rounded border border-gray-400 text-xl font-medium text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
      >
        {adding ? 'Adding...' : '+ Add Block'}
      </button>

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

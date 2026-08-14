// editor/src/components/LayoutCanvas.jsx

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useAddBlock } from '@/hooks/useAddBlock';
import { useRemoveBlock } from '@/hooks/useRemoveBlock';
import SortableComposition, { SLOT_ID } from '@/components/SortableComposition';
import BlockPicker from '@/components/blocks/BlockPicker';

/**
 * LayoutCanvas — renders a layout's own composition, split around the slot
 * marker that shows where page content inserts. Blocks (and the slot itself) are
 * drag-to-reorder via the shared SortableComposition.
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
  onReorder,
}) {
  const { user } = useAuth();
  const { addBlock, adding } = useAddBlock(layout, {
    type: 'layout',
    field: 'composition',
    onSaved: onLayoutSaved,
  });
  const { removeBlock } = useRemoveBlock(layout, {
    type: 'layout',
    field: 'composition',
    onSaved: onLayoutSaved,
  });
  // Mirrors the server's canEdit gate: every role but viewer can remove blocks
  const canRemove = user?.role !== 'viewer';
  const [pickerOpen, setPickerOpen] = useState(false);

  // Per-layout slot position (falls back to the schema default for old layouts).
  const slotPosition =
    layout.fields?.slotPosition ??
    schema?.fields?.composition?.slotPosition ??
    blocks.length;
  const allowedTypes = schema?.fields?.composition?.allowedTypes || [];

  // Combined sortable list: blocks plus the slot sentinel at its position. Each
  // block carries its composition row so we can rebuild both on drop.
  const composition = layout.fields?.composition || [];
  const items = [];
  blocks.forEach((block, i) => {
    if (i === slotPosition) items.push({ kind: 'slot', id: SLOT_ID });
    items.push({ kind: 'block', id: block.id, block, row: composition[i] });
  });
  if (slotPosition >= blocks.length) items.push({ kind: 'slot', id: SLOT_ID });

  async function handleSelectType(typeName) {
    setPickerOpen(false);
    await addBlock(typeName);
  }

  // Rebuild composition + slotPosition from the reordered item list.
  // ponytail: one block per row (current model); multi-cell rows would need
  // cell→row mapping.
  function handleReorder(moved) {
    onReorder?.({
      composition: moved.filter((it) => it.kind === 'block').map((it) => it.row),
      slotPosition: moved.findIndex((it) => it.kind === 'slot'),
    });
  }

  if (blocksLoading) {
    return <p className="text-gray-400">Loading blocks...</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <SortableComposition
        items={items}
        byId={byId}
        orderSignal={layout.fields?.composition}
        onReorder={handleReorder}
        onBlockSaved={onBlockSaved}
        onRemoveBlock={canRemove ? removeBlock : undefined}
      />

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

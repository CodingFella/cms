// editor/src/components/LayoutCanvas.jsx

import { useState, useMemo } from 'react';
import { DragDropProvider } from '@dnd-kit/react';
import { PointerSensor, KeyboardSensor, PointerActivationConstraints } from '@dnd-kit/dom';
import { closestCenter } from '@dnd-kit/collision';
import { useSortable, isSortable } from '@dnd-kit/react/sortable';
import { DragHandle } from '@/components/icons';
import { useAddBlock } from '@/hooks/useAddBlock';
import EntryCard from '@/components/blocks/EntryCard';
import BlockPicker from '@/components/blocks/BlockPicker';

// Sentinel id for the slot in the combined sortable list (not a composition row).
const SLOT_ID = '__slot__';

// Array move helper (since the new packages rely on standard state updates instead of exporting arrayMove)
function arrayMove(array, oldIndex, newIndex) {
  const result = [...array];
  const [removed] = result.splice(oldIndex, 1);
  result.splice(newIndex, 0, removed);
  return result;
}

// "Page content appears here" divider — a sortable item so it can be dragged
// among the blocks like a normal entity.
function SortableSlot({ index }) {
  const { ref, handleRef, isDragging } = useSortable({ id: SLOT_ID, index });
  return (
    <div
      ref={ref}
      className={`flex items-center gap-3 rounded border-2 border-dashed border-palm/40 bg-palm/5 px-4 py-6 text-sm font-medium text-palm ${isDragging ? 'opacity-50' : ''}`}
    >
      <button
        type="button"
        ref={handleRef}
        className="shrink-0 cursor-grab touch-none text-palm/70"
      >
        <DragHandle className="w-2 h-3" />
      </button>
      <span className="flex-1 text-center">Page content appears here</span>
    </div>
  );
}

// One sortable block: wires the modern dnd-kit/react/sortable hook into the EntryCard's drag handle.
function SortableBlock({ block, index, byId, onBlockSaved, collapsed }) {
  const {
    ref,
    handleRef,
    isDragging,
  } = useSortable({ id: block.id, index });

  const blockSchema = byId[block.entry.content_type_id]?.schema;

  return (
    <EntryCard
      entry={block.entry}
      schema={blockSchema}
      name={blockSchema?.label || 'Block'}
      saveType="block"
      defaultExpanded
      collapsed={collapsed}
      onSaved={(blockId, updated) => onBlockSaved?.(blockId, updated)}
      drag={{
        setNodeRef: ref,
        setActivatorNodeRef: handleRef,
        isDragging,
        // The new DOM adapter applies transforms optimistically under the hood and utilizes
        // event delegation. We provide empty fallbacks if EntryCard still expects them.
        attributes: {},
        listeners: {},
        style: {}
      }}
    />
  );
}

/**
 * LayoutCanvas — renders a layout's own composition, split around the slot
 * marker that shows where page content inserts. Blocks are drag-to-reorder.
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
  const { addBlock, adding } = useAddBlock(layout, {
    type: 'layout',
    field: 'composition',
    onSaved: onLayoutSaved,
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  // True while any drag is in progress — collapses every card temporarily.
  const [dragging, setDragging] = useState(false);

  // Initialize the new modular sensors.
  const sensors = useMemo(() => [
    PointerSensor.configure({
      activationConstraints: [
        new PointerActivationConstraints.Distance({ value: 4 }),
      ],
    }),
    KeyboardSensor,
  ], []);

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

  function handleDragEnd(event) {
    setDragging(false);

    const { canceled, operation } = event;
    if (canceled) return;

    const { source } = operation;
    // Type-guard to ensure the dragged entity is a sortable item
    if (!isSortable(source)) return;

    const { initialIndex, index } = source.sortable;
    if (initialIndex === index) return;

    // ponytail: one block per row (current model); multi-cell rows would need
    // cell→row mapping.
    const moved = arrayMove(items, initialIndex, index);
    const newSlot = moved.findIndex((it) => it.kind === 'slot');
    const newComposition = moved
      .filter((it) => it.kind === 'block')
      .map((it) => it.row);

    onReorder?.({ composition: newComposition, slotPosition: newSlot });
  }

  if (blocksLoading) {
    return <p className="text-gray-400">Loading blocks...</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <DragDropProvider
        sensors={sensors}
        collisionDetector={closestCenter}
        onDragStart={() => setDragging(true)}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-col gap-4">
          {items.map((item, idx) =>
            item.kind === 'slot' ? (
              <SortableSlot key={item.id} index={idx} />
            ) : (
              <SortableBlock
                key={item.id}
                block={item.block}
                index={idx}
                byId={byId}
                onBlockSaved={onBlockSaved}
                // collapsed={dragging}
              />
            ),
          )}
        </div>
      </DragDropProvider>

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
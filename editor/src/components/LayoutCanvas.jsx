// editor/src/components/LayoutCanvas.jsx

import { useState, useMemo, useRef, useEffect } from 'react';
import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import { PointerSensor, KeyboardSensor, PointerActivationConstraints } from '@dnd-kit/dom';
import { closestCenter } from '@dnd-kit/collision';
import { useSortable, isSortable } from '@dnd-kit/react/sortable';
import { OptimisticSortingPlugin } from '@dnd-kit/dom/sortable';
import { DragHandle } from '@/components/icons';
import StatusBadge from '@/components/StatusBadge';
import { useAddBlock } from '@/hooks/useAddBlock';
import EntryCard from '@/components/blocks/EntryCard';
import BlockPicker from '@/components/blocks/BlockPicker';

// Sentinel id for the slot in the combined sortable list (not a composition row).
const SLOT_ID = '__slot__';

// Drop the sliding "optimistic" reorder: the picked-up block stays pinned in
// place (as the "original spot" marker) and a drop line shows where it lands,
// instead of the whole list reshuffling under the cursor.
const pinnedPlugins = (defaults) =>
  defaults.filter((p) => p !== OptimisticSortingPlugin);

// Array move helper (since the new packages rely on standard state updates instead of exporting arrayMove)
function arrayMove(array, oldIndex, newIndex) {
  const result = [...array];
  const [removed] = result.splice(oldIndex, 1);
  result.splice(newIndex, 0, removed);
  return result;
}

// Which edge (if any) of row `i` shows the drop line, given the source's index
// `from` and the hovered index `over`. The block lands in the hovered row's
// slot (arrayMove(items, from, over)), so the line sits after the hovered row
// when moving down and before it when moving up.
function dropEdgeFor(i, from, over) {
  if (from == null || over == null || over === from || i !== over) return null;
  return over > from ? 'bottom' : 'top';
}

if (import.meta.env?.DEV) {
  console.assert(dropEdgeFor(3, 1, 3) === 'bottom', 'dropEdge: move down → bottom of hovered');
  console.assert(dropEdgeFor(1, 3, 1) === 'top', 'dropEdge: move up → top of hovered');
  console.assert(dropEdgeFor(2, 1, 3) === null, 'dropEdge: non-boundary row → none');
  console.assert(dropEdgeFor(1, 1, 1) === null, 'dropEdge: no move → none');
  // arrayMove target index equals the hovered index in both directions.
  console.assert(JSON.stringify(arrayMove([0, 1, 2, 3], 1, 3)) === '[0,2,3,1]', 'arrayMove down');
  console.assert(JSON.stringify(arrayMove([0, 1, 2, 3], 3, 1)) === '[0,3,1,2]', 'arrayMove up');
}

// A thin drop-line drawn in the gap above/below a row to mark where the dragged
// block will land. Absolutely positioned so it never affects layout/collision.
function DropLine({ edge }) {
  if (!edge) return null;
  return (
    <div
      className={`pointer-events-none absolute left-0 right-0 flex items-center ${
        edge === 'bottom' ? '-bottom-2' : '-top-2'
      }`}
    >
      <div className="h-2 w-2 -ml-0.5 rounded-full bg-sky" />
      <div className="h-0.5 flex-1 rounded-full bg-sky" />
    </div>
  );
}

// Compact card shown under the pointer while dragging (dnd-kit DragOverlay).
// It replaces the full-size block so tall, expanded blocks don't lug their whole
// body around the screen. Sized by its own content (see DragOverlay height:auto).
function DragGhost({ item, byId }) {
  if (item.kind === 'slot') {
    return (
      <div className="flex items-center gap-3 rounded border-2 border-dashed border-palm/50 bg-palm/10 px-4 py-3 text-sm font-medium text-palm shadow-lg ring-1 ring-palm/20">
        <DragHandle className="w-2 h-3 text-palm/70" />
        <span>Page content appears here</span>
      </div>
    );
  }
  const schema = byId[item.block.entry.content_type_id]?.schema;
  return (
    <div className="flex items-center gap-4 rounded border border-gray-300 bg-white px-4 py-2 shadow-lg ring-1 ring-gray-200">
      <DragHandle className="w-2 h-3 text-gray-500" />
      <span className="text-xl font-medium leading-[1.1] text-black">
        {schema?.label || 'Block'}
      </span>
      <StatusBadge entry={item.block.entry} />
    </div>
  );
}

// "Page content appears here" divider — a sortable item so it can be dragged
// among the blocks like a normal entity.
function SortableSlot({ index, dragActive, dropEdge }) {
  const { ref, handleRef, isDragging } = useSortable({
    id: SLOT_ID,
    index,
    plugins: pinnedPlugins,
  });
  return (
    <div
      ref={ref}
      className={`relative flex items-center gap-3 rounded border-2 border-dashed px-4 py-6 text-sm font-medium transition-opacity duration-200 ${
        isDragging
          ? 'border-sky/60 bg-sky/5 text-palm opacity-60'
          : 'border-palm/40 bg-palm/5 text-palm'
      } ${!isDragging && dragActive ? 'opacity-90' : ''}`}
    >
      <DropLine edge={dropEdge} />
      <button
        type="button"
        ref={handleRef}
        className={`shrink-0 touch-none text-palm/70 ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <DragHandle className="w-2 h-3" />
      </button>
      <span className="flex-1 text-center">
        {isDragging ? 'Original spot' : 'Page content appears here'}
      </span>
    </div>
  );
}

// One sortable block: wires the modern dnd-kit/react/sortable hook into the EntryCard's drag handle.
function SortableBlock({ block, index, byId, dragActive, dropEdge, onBlockSaved }) {
  const {
    ref,
    handleRef,
    isDragging,
  } = useSortable({ id: block.id, index, plugins: pinnedPlugins });

  const blockSchema = byId[block.entry.content_type_id]?.schema;

  return (
    <EntryCard
      entry={block.entry}
      schema={blockSchema}
      name={blockSchema?.label || 'Block'}
      saveType="block"
      defaultExpanded
      onSaved={(blockId, updated) => onBlockSaved?.(blockId, updated)}
      drag={{
        setNodeRef: ref,
        setActivatorNodeRef: handleRef,
        isDragging,
        dragActive,
        dropEdge,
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
  // The item currently being dragged. Doubles as the "rearrange mode" flag
  // (drives the ghost overlay + collapsing expanded blocks).
  const [activeItem, setActiveItem] = useState(null);
  // Index of the row the pointer is hovering during a drag (in `items` space);
  // the drop line renders at its edge and the block lands in its slot.
  const [overIndex, setOverIndex] = useState(null);
  // The dropped block's DOM node, held until the reorder save re-renders the
  // list, then scrolled into view so the user sees where it landed.
  const dropScrollRef = useRef(null);

  // Initialize the new modular sensors.
  const sensors = useMemo(() => [
    PointerSensor.configure({
      activationConstraints: [
        new PointerActivationConstraints.Distance({ value: 4 }),
      ],
    }),
    KeyboardSensor,
  ], []);

  // After a reorder saves and the list re-renders in its new order, bring the
  // dropped block into view (no-op if it's already visible) and flash it so the
  // user sees where it landed. Blocks re-expand from their collapsed rearrange
  // state when the drag ends, so we wait for that to finish before scrolling —
  // otherwise we'd target the collapsed layout and land short once it grows.
  // ponytail: 240ms tracks the 200ms grid-rows expand transition in BlockCard.
  useEffect(() => {
    const el = dropScrollRef.current;
    if (!el) return;
    dropScrollRef.current = null;
    const t = setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      el.classList.add('drop-flash');
      el.addEventListener(
        'animationend',
        () => el.classList.remove('drop-flash'),
        { once: true },
      );
    }, 240);
    return () => clearTimeout(t);
  }, [layout.fields?.composition]);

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

  // Index of the pinned "original spot" during a drag (null when not dragging).
  const fromIndex = activeItem
    ? items.findIndex((it) => it.id === activeItem.id)
    : null;

  async function handleSelectType(typeName) {
    setPickerOpen(false);
    await addBlock(typeName);
  }

  function handleDragStart(event) {
    const source = event.operation?.source;
    setOverIndex(null);
    if (source) setActiveItem(items.find((it) => it.id === source.id) || null);
  }

  // Track the hovered row so the drop line follows the pointer. With optimistic
  // sorting off, the target droppable's index is its static index in `items`.
  function handleDragOver(event) {
    const target = event.operation?.target;
    setOverIndex(target && isSortable(target) ? target.sortable.index : null);
  }

  function handleDragEnd(event) {
    const over = overIndex;
    const active = activeItem;
    setActiveItem(null);
    setOverIndex(null);
    if (event.canceled || !active || over == null) return;

    const fromIndex = items.findIndex((it) => it.id === active.id);
    if (fromIndex < 0 || over === fromIndex) return;

    // Hold the dropped node so the post-save effect can scroll it into view.
    dropScrollRef.current = event.operation?.source?.element ?? null;

    // ponytail: one block per row (current model); multi-cell rows would need
    // cell→row mapping. The block lands in the hovered row's slot.
    const moved = arrayMove(items, fromIndex, over);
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
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-col gap-4">
          {items.map((item, idx) => {
            const dropEdge = dropEdgeFor(idx, fromIndex, overIndex);
            return item.kind === 'slot' ? (
              <SortableSlot
                key={item.id}
                index={idx}
                dragActive={!!activeItem}
                dropEdge={dropEdge}
              />
            ) : (
              <SortableBlock
                key={item.id}
                block={item.block}
                index={idx}
                byId={byId}
                dragActive={!!activeItem}
                dropEdge={dropEdge}
                onBlockSaved={onBlockSaved}
              />
            );
          })}
        </div>
        {/* height:auto so the ghost is sized by its compact content, not by the
            (possibly tall) source block dnd-kit measured. Drop animation off:
            the source is pinned at its origin, so animating the ghost back to it
            would fly to the wrong place — the drop-flash marks the landing. */}
        <DragOverlay
          style={{ height: 'auto', maxHeight: 'none' }}
          dropAnimation={null}
        >
          {activeItem && <DragGhost item={activeItem} byId={byId} />}
        </DragOverlay>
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
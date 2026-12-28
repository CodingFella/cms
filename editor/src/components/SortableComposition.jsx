// editor/src/components/SortableComposition.jsx

import { useRef, useEffect } from 'react';
import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { pinnedPlugins, useSortableList } from '@/hooks/useSortableList';
import { DragHandle } from '@/components/icons';
import DropLine from '@/components/DropLine';
import StatusBadge from '@/components/StatusBadge';
import EntryCard from '@/components/blocks/EntryCard';

// Sentinel id for the layout's page-content slot (a sortable row, not a block).
export const SLOT_ID = '__slot__';

// Compact card shown under the pointer while dragging (dnd-kit DragOverlay).
// It replaces the full-size block so tall, expanded blocks don't lug their whole
// body around the screen. Sized by its own content (see DragOverlay height:auto).
function DragGhost({ item, byId }) {
  if (item.kind === 'slot') {
    return (
      <div className="flex items-center gap-3 rounded border border-dashed border-line-strong bg-white px-4 py-2.5 font-medium shadow-lg">
        <DragHandle className="w-2 h-3 text-ink-muted" />
        <span>Page content appears here</span>
      </div>
    );
  }
  const schema = byId[item.block.entry?.content_type_id]?.schema;
  return (
    <div className="flex h-10 items-center gap-3 rounded border border-line-strong bg-white px-4 shadow-lg">
      <DragHandle className="w-2 h-3 text-ink-muted" />
      <span className="font-semibold">
        {schema?.label || 'Block'}
      </span>
      {item.block.entry && <StatusBadge entry={item.block.entry} />}
    </div>
  );
}

// "Page content appears here" divider — a sortable item so it can be dragged
// among the blocks like a normal entity (layouts only).
function SortableSlot({ index, dragActive, dropEdge }) {
  const { ref, handleRef, isDragging } = useSortable({
    id: SLOT_ID,
    index,
    plugins: pinnedPlugins,
  });
  return (
    <div
      ref={ref}
      className={`relative flex items-center gap-3 rounded border border-dashed px-4 py-5 transition-opacity duration-200 ${
        isDragging
          ? 'border-sky/60 bg-sky/5 opacity-60'
          : 'border-line-strong text-ink-muted'
      } ${!isDragging && dragActive ? 'opacity-90' : ''}`}
    >
      <DropLine edge={dropEdge} />
      <button
        type="button"
        aria-label="Drag to reorder"
        ref={handleRef}
        className={`-m-2 shrink-0 touch-none p-2 ${isDragging ? 'cursor-grabbing!' : 'cursor-grab! hover:text-ink'}`}
      >
        <DragHandle className="w-2 h-3" />
      </button>
      <span className="flex-1 text-center">
        {isDragging ? 'Original spot' : 'Page content appears here'}
      </span>
    </div>
  );
}

// One sortable block: wires the dnd-kit/react/sortable hook into EntryCard's drag handle.
function SortableBlock({ block, index, number, byId, dragActive, dropEdge, onBlockSaved, onRemoveBlock }) {
  const { ref, handleRef, isDragging } = useSortable({
    id: block.id,
    index,
    plugins: pinnedPlugins,
  });

  // A block whose entry failed to load still occupies its slot in the
  // composition — render a placeholder rather than crashing the whole editor.
  if (!block.entry) {
    return (
      <div
        ref={ref}
        className="rounded border border-dashed border-danger/50 bg-danger/5 px-4 py-2.5 text-danger-ink"
      >
        This block could not be loaded ({block.id}).
      </div>
    );
  }

  const blockSchema = byId[block.entry.content_type_id]?.schema;

  return (
    <EntryCard
      entry={block.entry}
      schema={blockSchema}
      name={blockSchema?.label || 'Block'}
      number={number}
      saveType="block"
      defaultExpanded
      onSaved={(blockId, updated) => onBlockSaved?.(blockId, updated)}
      onDelete={
        onRemoveBlock &&
        (() => onRemoveBlock(block.id, blockSchema?.label || 'this block'))
      }
      drag={{
        setNodeRef: ref,
        setActivatorNodeRef: handleRef,
        isDragging,
        dragActive,
        dropEdge,
      }}
    />
  );
}

/**
 * SortableComposition - the drag-to-reorder surface for a layout's blocks and
 * its page-content slot (a page's body is a PageDocument instead). Pinned-origin + drop-line model:
 * the picked-up row stays put as the "original spot" and a blue line marks the
 * target.
 *
 * @param {Array}    items       - [{ id, kind:'block'|'slot', block?, row? }]
 * @param {Object}   byId        - content types keyed by content_type_id
 * @param {*}        orderSignal - value that changes when a reorder saves; keys
 *                                 the scroll-into-view effect (e.g. fields.body)
 * @param {Function} onReorder   - (movedItems) => void; parent rebuilds its save
 * @param {Function} onBlockSaved
 * @param {Function} [onRemoveBlock] - (blockId, label) => void; shows the trash
 *                                 icon on each block when provided
 */
export default function SortableComposition({
  items,
  byId,
  orderSignal,
  onReorder,
  onBlockSaved,
  onRemoveBlock,
}) {
  // The dropped block's DOM node, held until the reorder save re-renders the
  // list, then scrolled into view so the user sees where it landed.
  const dropScrollRef = useRef(null);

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
  }, [orderSignal]);

  // `activeItem` doubles as the "rearrange mode" flag (drives the ghost overlay
  // and collapses expanded blocks).
  const { activeItem, dropEdge, providerProps } = useSortableList(items, (moved, element) => {
    // Hold the dropped node so the post-save effect can scroll it into view.
    dropScrollRef.current = element;
    onReorder?.(moved); // parent rebuilds its own payload
  });

  return (
    <DragDropProvider {...providerProps}>
      <div className="flex flex-col gap-2.5">
        {items.map((item, idx) => {
          return item.kind === 'slot' ? (
            <SortableSlot
              key={item.id}
              index={idx}
              dragActive={!!activeItem}
              dropEdge={dropEdge(idx)}
            />
          ) : (
            <SortableBlock
              key={item.id}
              block={item.block}
              index={idx}
              number={items.slice(0, idx + 1).filter((it) => it.kind === 'block').length}
              byId={byId}
              dragActive={!!activeItem}
              dropEdge={dropEdge(idx)}
              onBlockSaved={onBlockSaved}
              onRemoveBlock={onRemoveBlock}
            />
          );
        })}
      </div>
      {/* height:auto so the ghost is sized by its compact content, not by the
          (possibly tall) source block dnd-kit measured. Drop animation off: the
          source is pinned at its origin, so animating the ghost back to it would
          fly to the wrong place — the drop-flash marks the landing. */}
      <DragOverlay style={{ height: 'auto', maxHeight: 'none' }} dropAnimation={null}>
        {activeItem && <DragGhost item={activeItem} byId={byId} />}
      </DragOverlay>
    </DragDropProvider>
  );
}

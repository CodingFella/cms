// editor/src/hooks/useSortableList.js

import { useMemo, useState } from 'react';
import { PointerSensor, KeyboardSensor, PointerActivationConstraints } from '@dnd-kit/dom';
import { closestCenter } from '@dnd-kit/collision';
import { isSortable } from '@dnd-kit/react/sortable';
import { OptimisticSortingPlugin } from '@dnd-kit/dom/sortable';
import { arrayMove, dropEdgeFor } from '@/utils/sorting';

/**
 * Pass as `plugins` to useSortable. Drops the sliding "optimistic" reorder: the
 * picked-up row stays pinned in place (as the "original spot" marker) and a
 * drop line shows where it lands, instead of the whole list reshuffling.
 */
export const pinnedPlugins = (defaults) =>
  defaults.filter((p) => p !== OptimisticSortingPlugin);

/**
 * Drag-to-reorder state for a list of `{ id }` items: pinned origin plus a
 * drop line. Spread `providerProps` on DragDropProvider.
 *
 * @param {{ id: string }[]} items
 * @param {(items: Array, element: Element|null) => void} onReorder - gets the
 *   moved list and the dropped row's DOM node
 * @returns {{ activeItem: Object|null, dropEdge: (index: number) => 'top'|'bottom'|null, providerProps: Object }}
 *   activeItem: the item being dragged; also the "rearrange mode" flag
 */
export function useSortableList(items, onReorder) {
  const [activeItem, setActiveItem] = useState(null);
  // Index of the hovered row (in `items` space); the drop line sits at its edge.
  const [overIndex, setOverIndex] = useState(null);

  const sensors = useMemo(
    () => [
      PointerSensor.configure({
        activationConstraints: [
          new PointerActivationConstraints.Distance({ value: 4 }),
        ],
      }),
      KeyboardSensor,
    ],
    [],
  );

  // Index of the pinned "original spot" during a drag (null when not dragging).
  const fromIndex = activeItem ? items.findIndex((it) => it.id === activeItem.id) : null;

  function onDragStart(event) {
    const source = event.operation?.source;
    setOverIndex(null);
    if (source) setActiveItem(items.find((it) => it.id === source.id) || null);
  }

  // With optimistic sorting off, the target droppable's index is its static
  // index in `items`.
  function onDragOver(event) {
    const target = event.operation?.target;
    setOverIndex(target && isSortable(target) ? target.sortable.index : null);
  }

  function onDragEnd(event) {
    const over = overIndex;
    const active = activeItem;
    setActiveItem(null);
    setOverIndex(null);
    if (event.canceled || !active || over == null) return;

    const from = items.findIndex((it) => it.id === active.id);
    if (from < 0 || over === from) return;
    onReorder?.(arrayMove(items, from, over), event.operation?.source?.element ?? null);
  }

  return {
    activeItem,
    dropEdge: (index) => dropEdgeFor(index, fromIndex, overIndex),
    providerProps: {
      sensors,
      collisionDetector: closestCenter,
      onDragStart,
      onDragOver,
      onDragEnd,
    },
  };
}

// editor/src/hooks/useSortableList.js

import { useEffect, useRef, useState } from 'react';
import { CollisionPriority, CollisionType } from '@dnd-kit/abstract';
import { Accessibility, PointerActivationConstraints, PointerSensor } from '@dnd-kit/dom';
import { OptimisticSortingPlugin } from '@dnd-kit/dom/sortable';
import { isSortable, useSortable } from '@dnd-kit/react/sortable';
import { arrayMove, dropDistance, dropEdgeFor } from '@/utils/sorting';
import { showMovedRow } from '@/utils/movedRow';

// The row stays in place and a line shows where it lands, instead of the whole
// list reshuffling.
const pinnedPlugins = (defaults) => defaults.filter((p) => p !== OptimisticSortingPlugin);

// Its instructions are for dragging by keyboard, but here the dots open a menu.
const plugins = (defaults) => defaults.filter((p) => p !== Accessibility);

// No KeyboardSensor either, because it takes Enter and Space from that menu.
const sensors = [
  PointerSensor.configure({
    activationConstraints: [new PointerActivationConstraints.Distance({ value: 4 })],
  }),
];

/**
 * How far the pointer is from the line a row shows when dropping there. Going by
 * the rows' centers would be off, because an open row can be many times as tall
 * as the next. Measured here, because dnd-kit's `shape` leaves out what is
 * scrolled out of view.
 */
const distanceTo = (row, y, source) =>
  dropDistance(
    y,
    row.element.getBoundingClientRect(),
    row.sortable.index,
    source.sortable.index,
  );

/** Collision detector: the nearest drop line wins. */
function nearestDropLine({ dragOperation: { source, position }, droppable }) {
  if (!droppable.element || !isSortable(droppable) || !isSortable(source)) return null;
  return {
    id: droppable.id,
    value: 1 / (distanceTo(droppable, position.current.y, source) + 1),
    type: CollisionType.Collision,
    priority: CollisionPriority.Normal,
  };
}

/**
 * The index of the row to drop on, from where the pointer was let go. The target
 * dnd-kit has by then can be of a moment earlier, after a quick drag.
 */
function dropIndex({ operation: { source, position }, nativeEvent }, manager) {
  const y = nativeEvent?.clientY ?? position.current.y;
  const rows = [...manager.registry.droppables].filter((d) => d.element && isSortable(d));
  const distances = rows.map((row) => distanceTo(row, y, source));
  return rows[distances.indexOf(Math.min(...distances))]?.sortable.index ?? -1;
}

/** Make a row draggable: { ref, handleRef, isDragging }. */
export function useSortableRow({ id, index, disabled = false }) {
  return useSortable({ id, index, disabled, plugins: pinnedPlugins });
}

/**
 * State of a list of `{ id }` items that can be put in another order. Used
 * through SortableList.
 *
 * @param {{ id: string }[]} items
 * @param {(items: Array) => void} onReorder
 * @param {(item: Object) => string} labelOf
 */
export function useSortableList(items, onReorder, labelOf) {
  const [activeItem, setActiveItem] = useState(null);
  // Index of the hovered row (in `items` space); the drop line sits at its edge.
  const [overIndex, setOverIndex] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  const fromIndex = activeItem ? items.findIndex((it) => it.id === activeItem.id) : null;

  // The moved row, until the new order shows. That can take a moment, because
  // layouts wait for the server.
  const movedRef = useRef(null);
  const order = items.map((it) => it.id).join();
  useEffect(() => {
    showMovedRow(movedRef.current);
    movedRef.current = null;
  }, [order]);

  function reorder(from, to, element) {
    if (from < 0 || to < 0 || to >= items.length || from === to) return;
    movedRef.current = element;
    setAnnouncement(`${labelOf(items[from])}: ${to + 1} of ${items.length}`);
    onReorder(arrayMove(items, from, to));
  }

  function onDragStart(event) {
    const source = event.operation?.source;
    setOverIndex(null);
    if (source) setActiveItem(items.find((it) => it.id === source.id) || null);
  }

  // With optimistic sorting off, the target's index is its static one in `items`.
  function onDragOver(event) {
    const target = event.operation?.target;
    setOverIndex(target && isSortable(target) ? target.sortable.index : null);
  }

  function onDragEnd(event, manager) {
    setActiveItem(null);
    setOverIndex(null);
    if (event.canceled || !activeItem) return;
    reorder(fromIndex, dropIndex(event, manager), event.operation.source?.element);
  }

  return {
    activeItem,
    announcement,
    rowProps: (index) => ({
      index,
      dropEdge: dropEdgeFor(index, fromIndex, overIndex),
      canMoveUp: index > 0,
      canMoveDown: index < items.length - 1,
      onMove: (direction, element) => reorder(index, index + direction, element),
    }),
    providerProps: {
      sensors,
      plugins,
      collisionDetector: nearestDropLine,
      onDragStart,
      onDragOver,
      onDragEnd,
    },
  };
}

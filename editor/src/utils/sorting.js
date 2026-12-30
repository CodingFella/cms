// editor/src/utils/sorting.js
//
// Pure reorder math for drag-to-reorder lists (see hooks/useSortableList).

/** Array move helper (the new dnd-kit packages don't export arrayMove). */
export function arrayMove(array, oldIndex, newIndex) {
  const result = [...array];
  const [removed] = result.splice(oldIndex, 1);
  result.splice(newIndex, 0, removed);
  return result;
}

/**
 * Which edge (if any) of row `i` shows the drop line, given the source's index
 * `from` and the hovered index `over`. The row lands in the hovered row's slot
 * (arrayMove(items, from, over)), so the line sits after the hovered row when
 * moving down and before it when moving up.
 */
export function dropEdgeFor(i, from, over) {
  if (from == null || over == null || over === from || i !== over) return null;
  return over > from ? 'bottom' : 'top';
}

/**
 * How far the pointer is from where row `i` would show the drop line, given the
 * source's index `from`. The source has no line, so either of its edges counts.
 */
export function dropDistance(y, { top, bottom }, i, from) {
  const above = Math.abs(y - top);
  const below = Math.abs(y - bottom);
  if (i === from) return Math.min(above, below);
  return i > from ? below : above;
}

/** Alt+Up and Alt+Down on a row move it: `onMove(direction, element)`. */
export function moveByKey(event, onMove) {
  const direction = { ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (!direction || !event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  onMove(direction, event.currentTarget.closest('[data-row]'));
}

// editor/src/components/SortableList.jsx

import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import DragGhost from '@/components/DragGhost';
import { useSortableList } from '@/hooks/useSortableList';

/**
 * SortableList - rows that can be put in another order, by dragging or by steps.
 * While dragging, the row stays where it was, faded, and a line marks where it
 * will land. Each row calls `useSortableRow` and shows a RowHandle.
 *
 * @param {{ id: string }[]} items
 * @param {Function} onReorder - (items) => void
 * @param {Function} labelOf   - (item) => string, for the ghost and screen readers
 * @param {Function} children  - (rowProps) => ReactNode. `rowProps(index)` gives
 *   a row { index, dropEdge, onMove, canMoveUp, canMoveDown }.
 */
export default function SortableList({ items, onReorder, labelOf, children }) {
  const { activeItem, rowProps, announcement, providerProps } = useSortableList(
    items,
    onReorder,
    labelOf,
  );
  return (
    <DragDropProvider {...providerProps}>
      {children(rowProps)}
      {/* Absolute, or a parent with a gap would leave one for it, except during a drag. */}
      <div className="absolute">
        {/* height:auto, or the ghost gets the height of the row. No drop animation,
            because it would fly back to where the row was. */}
        <DragOverlay style={{ height: 'auto', maxHeight: 'none' }} dropAnimation={null}>
          {activeItem && <DragGhost label={labelOf(activeItem)} />}
        </DragOverlay>
        <span role="status" className="sr-only">
          {announcement}
        </span>
      </div>
    </DragDropProvider>
  );
}

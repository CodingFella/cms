// editor/src/components/fields/TableField.jsx

import { useId } from 'react';
import AddButton from '@/components/AddButton';
import DropLine from '@/components/DropLine';
import RowHandle from '@/components/RowHandle';
import SortableList from '@/components/SortableList';
import { ChevronRight } from '@/components/icons';
import { useSortableRow } from '@/hooks/useSortableList';
import { useTable } from '@/hooks/useTable';
import { moveByKey } from '@/utils/sorting';
import { isGroupRow } from '../../../../server/src/tables.js';
import ColumnMenu from './ColumnMenu';
import { Field } from './Field';
import { GrowingTextarea } from './GrowingTextarea';
import { controlClass } from './styles';

/** From this length on, the name of a column gets a field for a short one. */
const LONG_NAME = 20;

const rowName = ({ cells, index }) => cells[0]?.trim() || `Row ${index + 1}`;
const columnName = ({ text }, x) => text.trim() || `Column ${x + 1}`;

const cellClass = 'min-w-0 border-line not-first:border-l has-[textarea:focus]:outline-2 has-[textarea:focus]:-outline-offset-2 has-[textarea:focus]:outline-ink';

function Row({ row, columns, onCell, onRemove, index, dropEdge, onMove, canMoveUp, canMoveDown }) {
  const { ref, handleRef, isDragging } = useSortableRow({ id: row.id, index });
  const name = rowName(row);
  const isGroup = isGroupRow(row.cells);

  return (
    <div
      ref={ref}
      data-row
      onKeyDown={(event) => moveByKey(event, onMove)}
      className={`relative border-t border-line ${isDragging ? 'opacity-45' : ''}`}
    >
      <DropLine edge={dropEdge} flush />
      <RowHandle
        ref={handleRef}
        name={name}
        dragging={isDragging}
        onMove={onMove}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        onRemove={onRemove}
        keepReason={onRemove ? undefined : 'At least 1'}
      />
      <div className="grid" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
        {columns.map((column, x) => (
          <div
            key={column.id}
            className={`${cellClass} ${x === 0 ? 'bg-panel font-medium' : ''} ${isGroup ? 'font-semibold' : ''}`}
          >
            <GrowingTextarea
              bare
              singleLine
              className="h-full"
              data-cell={`${index + 1},${x}`}
              aria-label={x === 0 ? `Name of row ${index + 1}` : `${name}, ${columnName(column, x)}`}
              value={row.cells[x] ?? ''}
              onChange={(text) => onCell(index + 1, x, text)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * TableField - a table that is filled in like a sheet (schema type "table"). Tab goes
 * to the next cell and Enter to the one below; cells pasted from Excel and the like
 * spread out from the cell with the cursor.
 *
 * Its value is { columns: [{ text, short? }], rows: [[string]] }, with plain text only.
 * The first row and column are always headings, and no cells can be merged, so that
 * every table can be used with a screen reader and on a phone.
 */
export function TableField({ name, schema, value, onChange, error }) {
  const labelId = useId();
  const {
    columns,
    rows,
    gridRef,
    onKeyDown,
    onPaste,
    setCell,
    setShort,
    addRow,
    removeRow,
    reorderRows,
    addColumn,
    canRemoveColumn,
    removeColumn,
    moveColumn,
  } = useTable(value, onChange);
  const long = columns
    .map((column, x) => ({ ...column, x }))
    .filter(({ text, short, x }) => x > 0 && (short || text.length >= LONG_NAME));

  return (
    <div>
      <Field schema={schema} name={name} labelId={labelId} error={error}>
        <div
          ref={gridRef}
          role="group"
          aria-labelledby={labelId}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          className={controlClass(error)}
        >
          <div className="grid" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
            {columns.map((column, x) => (
              <div key={column.id} className={`${cellClass} flex items-start bg-panel font-semibold`}>
                <GrowingTextarea
                  bare
                  singleLine
                  className="h-full min-w-0 flex-1"
                  data-cell={`0,${x}`}
                  aria-label={`Heading of column ${x + 1}`}
                  placeholder={`Column ${x + 1}`}
                  value={column.text}
                  onChange={(text) => setCell(0, x, text)}
                />
                <ColumnMenu
                  name={columnName(column, x)}
                  onMove={(direction) => moveColumn(x, direction)}
                  canMoveLeft={x > 0}
                  canMoveRight={x < columns.length - 1}
                  onRemove={() => removeColumn(x)}
                  canRemove={canRemoveColumn}
                />
              </div>
            ))}
          </div>
          <SortableList items={rows} onReorder={reorderRows} labelOf={rowName}>
            {(rowProps) =>
              rows.map((row, y) => (
                <Row
                  key={row.id}
                  row={row}
                  columns={columns}
                  onCell={setCell}
                  onRemove={rows.length > 1 ? () => removeRow(y) : undefined}
                  {...rowProps(y)}
                />
              ))
            }
          </SortableList>
        </div>

        <div className="flex gap-5">
          {addRow && <AddButton onClick={addRow}>Add row</AddButton>}
          {addColumn && <AddButton onClick={addColumn}>Add column</AddButton>}
        </div>
      </Field>
      {long.length > 0 && (
        <details className="group mt-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 self-start py-1 text-ink-muted hover:text-ink [&::-webkit-details-marker]:hidden">
            <ChevronRight className="h-3 w-2 transition-transform group-open:rotate-90" />
            Short names for phones
          </summary>
          <p className="pt-1 pb-3 text-xs text-ink-muted">
            On phones each row is a list, and repeats the names of the columns. Short ones make it easier to read.
          </p>
          <div className="flex flex-col gap-3">
            {long.map(({ id, x, text, short }) => (
              <Field key={id} schema={{ label: columnName({ text }, x) }} htmlFor={`${labelId}-${id}`}>
                <GrowingTextarea
                  id={`${labelId}-${id}`}
                  singleLine
                  value={short || ''}
                  onChange={(next) => setShort(x, next)}
                />
              </Field>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

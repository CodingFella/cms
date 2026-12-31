// editor/src/hooks/useTable.js

import { useEffect, useRef, useState } from 'react';
import { arrayMove } from '@/utils/sorting';
import { blankTable, pasteCells, readClipboardCells } from '@/utils/tables';
import { MAX_TABLE_COLUMNS, MAX_TABLE_ROWS } from '../../../server/src/tables.js';

const MIN_COLUMNS = 2;

const newId = () => Math.random().toString(36).slice(2);

/** Ids that follow the items of a list, which have none of their own. */
function useIds(length) {
  const [ids, setIds] = useState(() => Array.from({ length }, newId));
  if (ids.length !== length) setIds(Array.from({ length }, (_, i) => ids[i] ?? newId()));
  return [ids, setIds];
}

/**
 * The state behind TableField: a grid whose row 0 has the headings of the columns.
 *
 * @param {Object|string} value - { columns: [{ text, short? }], rows: [[string]] }, or ''
 * @param {Function} onChange   - (table) => void
 */
export function useTable(value, onChange) {
  const [blank] = useState(blankTable);
  const table = value?.columns ? value : blank;
  const { columns, rows } = table;
  const [rowIds, setRowIds] = useIds(rows.length);
  const [columnIds, setColumnIds] = useIds(columns.length);

  const gridRef = useRef(null);
  const nextFocusRef = useRef(null); // the cell that gets the focus once it is there
  useEffect(() => {
    const cell = nextFocusRef.current;
    nextFocusRef.current = null;
    if (cell) gridRef.current.querySelector(`[data-cell="${cell}"]`)?.focus();
  });

  /** Changes every row, also the one with the headings, in the same way. */
  const changeColumns = (change) =>
    onChange({ columns: change(columns), rows: rows.map((row) => change(columns.map((_, x) => row[x] ?? ''))) });

  function setCell(y, x, text) {
    if (y === 0) {
      onChange({ ...table, columns: columns.map((column, i) => (i === x ? { ...column, text } : column)) });
      return;
    }
    const row = columns.map((_, i) => (i === x ? text : (rows[y - 1][i] ?? '')));
    onChange({ ...table, rows: rows.map((old, i) => (i === y - 1 ? row : old)) });
  }

  function addRow(x = 0) {
    if (rows.length >= MAX_TABLE_ROWS) return;
    nextFocusRef.current = `${rows.length + 1},${x}`;
    onChange({ ...table, rows: [...rows, columns.map(() => '')] });
  }

  /** The cell that an event comes from: [row, column], or null. */
  const cellOf = ({ target }) => target.dataset.cell?.split(',').map(Number) || null;

  function onKeyDown(event) {
    const cell = cellOf(event);
    // Enter also confirms a word in Japanese and the like (`isComposing`).
    if (!cell || event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const [y, x] = cell;
    const to = y + (event.shiftKey ? -1 : 1);
    if (to > rows.length) addRow(x);
    else gridRef.current.querySelector(`[data-cell="${to},${x}"]`)?.focus();
  }

  function onPaste(event) {
    const cell = cellOf(event);
    const cells = cell && readClipboardCells(event.clipboardData);
    if (!cells) return;
    event.preventDefault();
    onChange(pasteCells(table, cells, ...cell));
  }

  return {
    columns: columns.map((column, x) => ({ ...column, id: columnIds[x] })),
    rows: rows.map((cells, y) => ({ id: rowIds[y], cells, index: y })),
    gridRef,
    onKeyDown,
    onPaste,
    setCell,
    setShort(x, short) {
      const { text } = columns[x];
      const column = short ? { text, short } : { text };
      onChange({ ...table, columns: columns.map((old, i) => (i === x ? column : old)) });
    },
    addRow: rows.length < MAX_TABLE_ROWS ? () => addRow() : null,
    removeRow(y) {
      setRowIds(rowIds.filter((_, i) => i !== y));
      onChange({ ...table, rows: rows.filter((_, i) => i !== y) });
    },
    reorderRows(moved) {
      setRowIds(moved.map(({ id }) => id));
      onChange({ ...table, rows: moved.map(({ cells }) => cells) });
    },
    addColumn:
      columns.length < MAX_TABLE_COLUMNS
        ? () => {
            nextFocusRef.current = `0,${columns.length}`;
            onChange({ columns: [...columns, { text: '' }], rows: rows.map((row) => [...row, '']) });
          }
        : null,
    canRemoveColumn: columns.length > MIN_COLUMNS,
    removeColumn(x) {
      setColumnIds(columnIds.filter((_, i) => i !== x));
      changeColumns((list) => list.filter((_, i) => i !== x));
    },
    moveColumn(x, direction) {
      setColumnIds(arrayMove(columnIds, x, x + direction));
      changeColumns((list) => arrayMove(list, x, x + direction));
    },
  };
}

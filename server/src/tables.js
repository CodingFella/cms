// src/tables.js
// The rules for tables, shared by the server, the import from scu.edu and the editor
// (its paste and its table field), so that they agree on what a table is.
// Plain data only: no HTML, and nothing that needs Node or a browser.

export const MAX_TABLE_COLUMNS = 10;
export const MAX_TABLE_ROWS = 200;

const MAX_LIST_COLUMNS = 3;
/** A cell with more lines than this holds a list, or a text of its own. */
const MAX_CELL_LINES = 2;
/** Lines up to this long fit beside each other in three columns. */
const SHORT_LINE = 40;
/** Lines longer than this are text, and no items of a list. */
const MAX_ITEM = 100;

const isBlank = (text) => !text?.trim();
const isBlankRow = (row) => row.every(isBlank);

/** Whether a row has only its first cell: a heading for the rows below it. */
export const isGroupRow = ([name, ...cells]) => !isBlank(name) && cells.every(isBlank);

/** Whether a value has the shape of a table: { columns: [{ text, short? }], rows: [[string]] }. */
export function isTable(value) {
  const isText = (text) => typeof text === 'string';
  return (
    Array.isArray(value?.columns) &&
    Array.isArray(value.rows) &&
    value.columns.every((column) => isText(column?.text) && (column.short === undefined || isText(column.short))) &&
    value.rows.every((row) => Array.isArray(row) && row.length <= value.columns.length && row.every(isText))
  );
}

/** Whether nobody has filled in anything yet. */
export const isEmptyTable = ({ columns, rows }) =>
  columns.every(({ text }) => isBlank(text)) && rows.every(isBlankRow);

/** @returns {string|null} what an editor still has to correct in a table */
export function tableError({ columns, rows }) {
  if (columns.length < 2) return 'Must have at least 2 columns. For one, use a list';
  if (columns.length > MAX_TABLE_COLUMNS) return `Must have at most ${MAX_TABLE_COLUMNS} columns`;
  if (rows.length > MAX_TABLE_ROWS) return `Must have at most ${MAX_TABLE_ROWS} rows`;
  // The corner may stay empty, as it often does.
  const unnamed = columns.findIndex(({ text }, i) => i > 0 && isBlank(text));
  if (unnamed > 0) return `Column ${unnamed + 1} needs a heading`;
  const nameless = rows.findIndex((row) => isBlank(row[0]) && !isBlankRow(row));
  if (nameless >= 0) return `Row ${nameless + 1} needs a name in its first column`;
  if (rows.every((row) => isBlankRow(row) || isGroupRow(row))) return 'Fill in at least one row';
  return null;
}

/** Numbers, also with a unit or range: "87.5", "$1,200", "15%", "3-5". */
const NUMBER = /^[~<>≤≥]?\s*[-−+]?[$€£]?\d[\d.,]*(\s?[-–]\s?[$€£]?\d[\d.,]*)?\s?[%*]?$/;
const NO_VALUE = /^([-–—]|n\/?a)?$/i;

function isNumberColumn(rows, index) {
  const values = rows.map((row) => (row[index] || '').trim()).filter((text) => !NO_VALUE.test(text));
  return values.length > 0 && values.every((text) => NUMBER.test(text));
}

/**
 * A table as its template needs it, without blank rows.
 * @returns {{ columns: { text: string, isNumber: boolean }[],
 *   groups: { heading: string|null, rows: { name: string, cells: Object[] }[] }[],
 *   stack: 'sm'|'md'|'lg' }} `stack`: how wide it must be to stay a table, see the
 *   variant `stacked` in assets/css/theme.css
 */
export function tableParts(table) {
  if (!isTable(table)) return { columns: [], groups: [] };
  const rows = table.rows.filter((row) => !isBlankRow(row));
  const columns = table.columns.map(({ text, short }, i) => ({
    text,
    label: isBlank(short) ? text : short,
    isNumber: i > 0 && isNumberColumn(rows, i),
  }));
  const groups = [];
  for (const row of rows) {
    if (isGroupRow(row)) {
      groups.push({ heading: row[0], rows: [] });
      continue;
    }
    if (!groups.length) groups.push({ heading: null, rows: [] });
    const cells = columns.slice(1).map((column, i) => ({ ...column, text: row[i + 1] || '' }));
    groups.at(-1).rows.push({ name: row[0] || '', cells });
  }
  return { columns, groups, stack: columns.length > 6 ? 'lg' : columns.length > 4 ? 'md' : 'sm' };
}

// --- Tables from elsewhere ---------------------------------------------------
// Whoever reads the HTML gives each row as a list of cells, { lines: string[],
// isHeading?: boolean }: the text of each paragraph, list item and heading in it, and
// whether it is only a heading.

const linesOf = (cells) => cells.flatMap(({ lines }) => lines);
const hasText = (row) => linesOf(row).some((line) => !isBlank(line));

/**
 * Whether a table only puts things beside each other: it has a single row, a single
 * column, lists in most of its cells, or one row of lists below its headings. Values to
 * compare are one to a cell.
 */
export function isLayoutTable(rows) {
  const filled = rows.filter(hasText);
  if (filled.length < 2 || Math.max(...filled.map((row) => row.length)) < 2) return true;
  if (filled.length === 2) {
    const [heads, only] = filled;
    if (heads.every(({ isHeading }) => isHeading) || only.some(({ lines }) => lines.length > 1)) return true;
  }
  const cells = filled.slice(1).flat().filter(({ lines }) => lines.length);
  return cells.filter(({ lines }) => lines.length > MAX_CELL_LINES).length > cells.length / 2;
}

/** Whether the lines of a layout table can be the items of lists: more than one, and none a text. */
export const fitsList = (lines) => lines.length > 1 && lines.every((line) => line.length <= MAX_ITEM);

/**
 * The classes of a list that was in a table with this many columns; none for one that
 * is better off as an ordinary list, because its lines are long.
 */
export function listClass(lines, tableColumns) {
  const isShort = lines.every((line) => line.length <= SHORT_LINE);
  const columns = isShort ? MAX_LIST_COLUMNS : Math.min(tableColumns, MAX_LIST_COLUMNS);
  return columns > 1 ? `list-none list-columns-${columns}` : '';
}

/** The value of a table field. The first row becomes the headings of the columns. */
export function toTable(rows) {
  const texts = rows.filter(hasText).map((row) => row.map(({ lines }) => lines.join(' ').trim()));
  const width = Math.max(...texts.map((row) => row.length));
  const [head, ...others] = texts.map((row) => [...row, ...Array(width - row.length).fill('')]);
  return { columns: head.map((text) => ({ text })), rows: others };
}

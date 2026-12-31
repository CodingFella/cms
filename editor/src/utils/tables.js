// editor/src/utils/tables.js
//
// Tables that come from elsewhere: Excel, Google Sheets, Word and web pages all put
// theirs on the clipboard as HTML. What counts as a table is up to the server's
// rules, so that a pasted table and an imported one turn out the same.

import {
  fitsList,
  isLayoutTable,
  listClass,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  toTable,
} from '../../../server/src/tables.js';

const LINES = 'p, li, h1, h2, h3, h4, h5, h6';
const HEADING = /^H[1-6]$/;

const textOf = (node) => node.textContent.replace(/\s+/g, ' ').trim();
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** What a line break separates, as elements of their own. */
function splitAtBreaks(cell) {
  const parts = [cell.ownerDocument.createElement('p')];
  for (const node of [...cell.childNodes]) {
    if (node.nodeName === 'BR') parts.push(cell.ownerDocument.createElement('p'));
    else parts.at(-1).append(node.cloneNode(true));
  }
  return parts;
}

/** The lines of a cell as elements, without empty ones. */
function linesIn(cell) {
  const lines = [...cell.querySelectorAll(LINES)].filter((line) => !line.querySelector(LINES));
  const letters = (nodes) => nodes.map((node) => node.textContent).join('').replace(/\s/g, '');
  const found = letters(lines) === letters([cell]) ? lines : splitAtBreaks(cell);
  return found.filter((line) => textOf(line));
}

/**
 * The cells of a table by row, as the server's tables.js takes them. A cell across
 * several columns or rows is in each of them, because tables here have no merged
 * cells; one across the whole table is a heading for the rows below it.
 */
function readRows(table) {
  const rows = [...table.rows].map(() => []);
  [...table.rows].forEach((row, y) => {
    for (const cell of row.cells) {
      const nodes = linesIn(cell);
      const isHeading = nodes.length === 1 && HEADING.test(nodes[0].tagName);
      const read = { nodes, lines: nodes.map(textOf), isHeading, isHeader: cell.tagName === 'TH' };
      let x = 0;
      while (rows[y][x]) x++;
      const width = row.cells.length > 1 ? cell.colSpan : 1;
      const height = Math.min(cell.rowSpan || 1, rows.length - y);
      for (let dy = 0; dy < height; dy++) {
        for (let dx = 0; dx < width; dx++) rows[y + dy][x + dx] = read;
      }
    }
  });
  const width = Math.max(0, ...rows.map((row) => row.length));
  const empty = { nodes: [], lines: [], isHeading: false };
  return rows.map((row) => Array.from({ length: width }, (_, x) => row[x] || empty));
}

/** A layout table as headings and lists with columns, or null if its lines are no items of a list. */
function toLists(rows) {
  const parts = []; // { heading?, lines }
  rows[0].forEach((_, x) => {
    for (const { nodes, isHeader } of rows.map((row) => row[x])) {
      for (const node of nodes) {
        if (HEADING.test(node.tagName) || isHeader) parts.push({ heading: textOf(node), lines: [] });
        else if (parts.length) parts.at(-1).lines.push(node);
        else parts.push({ lines: [node] });
      }
    }
  });
  if (!parts.some(({ lines }) => lines.length > 1)) return null;
  if (parts.some(({ lines }) => lines.length > 1 && !fitsList(lines.map(textOf)))) return null;
  return parts
    .map(({ heading, lines }) => {
      const title = heading ? `<h3>${escapeHtml(heading)}</h3>` : '';
      if (lines.length < 2) return title + lines.map((line) => `<p>${line.innerHTML}</p>`).join('');
      // The longest of the lines that its line breaks make says how wide an item is.
      const widths = lines.flatMap(splitAtBreaks).map(textOf);
      const look = listClass(widths, heading ? 1 : rows[0].length);
      const items = lines.map((line) => `<li><p>${line.innerHTML}</p></li>`).join('');
      return `${title}<ul class="${look}">${items}</ul>`;
    })
    .join('');
}

/**
 * Pasted HTML without its tables: values to compare become table blocks, and what a
 * table only put side by side becomes lists or text.
 *
 * @param {string}  html
 * @param {Object}  opts
 * @param {((table: Object, title: string) => string)|null} opts.addTable - Makes a block of
 *   a table and returns the HTML that stands for it; null where there are no such blocks
 * @param {boolean} [opts.keepTables] - Don't make lists of any table
 * @returns {{ html: string, became: 'table'|'lists'|'text'|null, lostLinks: boolean }}
 *   `became`: what to tell about; null if there was nothing to decide
 */
export function convertTables(html, { addTable, keepTables = false }) {
  if (!/<table/i.test(html)) return { html, became: null, lostLinks: false };
  const doc = parse(html);
  const found = new Set();
  let lostLinks = false;

  for (const table of [...doc.querySelectorAll('table')]) {
    if (!doc.contains(table) || table.parentElement.closest('table')) continue;
    const rows = readRows(table);
    const filled = rows.filter((row) => row.some(({ lines }) => lines.length));
    const isOneLine = filled.length < 2 && filled.flat().every(({ lines }) => lines.length < 2);
    let result;
    if (isOneLine) {
      // Excel makes a table of a single cell too.
      const cells = filled.flat().flatMap(({ nodes }) => nodes);
      result = cells.length ? `<p>${cells.map((node) => node.innerHTML).join(' ')}</p>` : '';
    } else if (addTable && (keepTables || !isLayoutTable(rows))) {
      lostLinks ||= !!table.querySelector('td a[href], th a[href]');
      result = addTable(toTable(rows), table.caption ? textOf(table.caption) : '');
      found.add('table');
    } else {
      const lists = toLists(filled);
      result =
        lists ??
        filled.flat().flatMap(({ nodes }) => nodes).map((node) => `<p>${node.innerHTML}</p>`).join('');
      if (rows[0].length > 1) found.add(lists ? 'lists' : 'text');
    }
    const box = doc.createElement('template');
    box.innerHTML = result;
    table.replaceWith(box.content);
  }

  const became = ['lists', 'text', 'table'].find((kind) => found.has(kind)) || null;
  return { html: doc.body.innerHTML, became, lostLinks };
}

/**
 * The cells on the clipboard as rows of text, for pasting into a table; null if there is
 * only text for one cell.
 * @param {DataTransfer} clipboard
 */
export function readClipboardCells(clipboard) {
  const html = clipboard.getData('text/html');
  const table = /<table/i.test(html) ? parse(html).querySelector('table') : null;
  const rows = table
    ? readRows(table).map((row) => row.map(({ lines }) => lines.join(' ')))
    : clipboard
        .getData('text/plain')
        .replace(/\r?\n$/, '')
        .split(/\r?\n/)
        .map((line) => line.split('\t').map((cell) => cell.trim()));
  // Lines without a tab are the lines of a text, and not a column.
  const isCells = table ? rows.length > 1 || rows[0]?.length > 1 : rows.some((row) => row.length > 1);
  return isCells ? rows : null;
}

/** What a new table starts with. */
export const blankTable = () => ({
  columns: Array.from({ length: 3 }, () => ({ text: '' })),
  rows: Array.from({ length: 3 }, () => ['', '', '']),
});

/**
 * A table with cells written into it from one cell on, and as many more rows and
 * columns as they need. Row 0 has the headings of the columns.
 */
export function pasteCells({ columns, rows }, cells, atRow, atColumn) {
  const grid = [columns.map(({ text }) => text), ...rows];
  const isBlank = grid.flat().every((text) => !text);
  const wide = Math.max(...cells.map((row) => row.length));
  // A blank table gets the size of what is pasted.
  const fits = isBlank && atRow === 0 && atColumn === 0;
  const width = Math.min(MAX_TABLE_COLUMNS, Math.max(fits ? 0 : columns.length, atColumn + wide));
  const height = Math.min(MAX_TABLE_ROWS + 1, Math.max(fits ? 2 : grid.length, atRow + cells.length));
  const next = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => cells[y - atRow]?.[x - atColumn] ?? grid[y]?.[x] ?? ''),
  );
  return {
    columns: next[0].map((text, x) => ({ ...columns[x], text })),
    rows: next.slice(1),
  };
}

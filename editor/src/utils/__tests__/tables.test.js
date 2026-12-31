import { describe, expect, it, vi } from 'vitest';
import { blankTable, convertTables, pasteCells, readClipboardCells } from '@/utils/tables';

const clipboard = (html, text = '') => ({
  getData: (type) => ({ 'text/html': html, 'text/plain': text })[type],
});

// As Excel and Google Sheets write it, with their own styles left out
const SHEET = `<meta charset="utf-8"><table><colgroup><col width="100"></colgroup><tbody>
  <tr><td>Program</td><td>Units</td><td>Term</td></tr>
  <tr><td colspan="3">Engineering</td></tr>
  <tr><td>Civil</td><td rowspan="2">195</td><td>Fall</td></tr>
  <tr><td>Web<br>Design</td><td><a href="/x">Spring</a></td></tr></tbody></table>`;
const VALUE = {
  columns: [{ text: 'Program' }, { text: 'Units' }, { text: 'Term' }],
  rows: [['Engineering', '', ''], ['Civil', '195', 'Fall'], ['Web Design', '195', 'Spring']],
};

describe('convertTables', () => {
  it('makes a block of values to compare, and says when links are lost', () => {
    const addTable = vi.fn(() => '<div data-embed="new-1"></div>');
    const result = convertTables(`<p>Before</p>${SHEET}<p>After</p>`, { addTable });
    expect(addTable).toHaveBeenCalledWith(VALUE, '');
    expect(result.html).toMatch(/<p>Before<\/p>.*<div data-embed="new-1"><\/div><p>After<\/p>/);
    expect(result).toMatchObject({ became: 'table', lostLinks: true });
  });

  const names = `<table><tr>
    <td><h5>First</h5><p><b>Ann</b></p><p>Bo</p></td><td><p>Cy</p><p>&nbsp;</p><h5>Second</h5><p>Di</p><p>Ed</p></td></tr></table>`;

  it('makes lists with columns of names, unless told to keep the table', () => {
    const addTable = vi.fn(() => '<div></div>');
    const list = (...items) =>
      `<ul class="list-none list-columns-3">${items.map((item) => `<li><p>${item}</p></li>`).join('')}</ul>`;
    expect(convertTables(names, { addTable })).toMatchObject({
      html: `<h3>First</h3>${list('<b>Ann</b>', 'Bo', 'Cy')}<h3>Second</h3>${list('Di', 'Ed')}`,
      became: 'lists',
    });
    expect(addTable).not.toHaveBeenCalled();
    expect(convertTables(names, { addTable, keepTables: true }).became).toBe('table');
  });

  it('makes text of a layout with long text, without losing any', () => {
    const long = 'A sentence that goes on for a while, as in a page with two columns. '.repeat(3);
    const html = `<table><tr><td>Note: <p>${long}</p></td><td><p>${long}</p><p>End</p></td></tr></table>`;
    const result = convertTables(html, { addTable: vi.fn() });
    expect(result.became).toBe('text');
    expect(result.html).toMatch(/Note:.*End/s);
    expect(result.html).not.toContain('<table');
  });

  it('is silent about a single cell, and leaves everything else alone', () => {
    const cell = convertTables('<table><tr><td>One</td></tr></table>', { addTable: vi.fn() });
    expect(cell).toMatchObject({ html: '<p>One</p>', became: null });
    expect(convertTables('<p>Text</p>', {}).html).toBe('<p>Text</p>');
  });
});

describe('pasting into a table', () => {
  it('reads cells from HTML or tabs, and leaves other text to the cell', () => {
    expect(readClipboardCells(clipboard(SHEET))[2]).toEqual(['Civil', '195', 'Fall']);
    expect(readClipboardCells(clipboard('', 'a\tb\r\nc\t\r\n'))).toEqual([['a', 'b'], ['c', '']]);
    expect(readClipboardCells(clipboard('', 'one\ntwo'))).toBeNull();
    expect(readClipboardCells(clipboard('<table><tr><td>One</td></tr></table>', 'One'))).toBeNull();
  });

  it('gives a blank table the size of the paste', () => {
    expect(pasteCells(blankTable(), [['a', 'b'], ['c', 'd']], 0, 0)).toEqual({
      columns: [{ text: 'a' }, { text: 'b' }],
      rows: [['c', 'd']],
    });
  });

  it('writes over cells from the cursor on, adding rows and columns', () => {
    const table = { columns: [{ text: 'A', short: 'a' }, { text: 'B' }], rows: [['1', '2']] };
    expect(pasteCells(table, [['x', 'y'], ['z', 'w']], 1, 1)).toEqual({
      columns: [{ text: 'A', short: 'a' }, { text: 'B' }, { text: '' }],
      rows: [['1', 'x', 'y'], ['', 'z', 'w']],
    });
  });

  it('stops at the largest table there can be', () => {
    const { columns, rows } = pasteCells(blankTable(), Array(300).fill(Array(14).fill('x')), 0, 0);
    expect([columns.length, rows.length]).toEqual([10, 200]);
  });
});

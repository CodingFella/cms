import { describe, expect, it } from 'vitest';
import {
  fitsList,
  isLayoutTable,
  isTable,
  listClass,
  MAX_TABLE_COLUMNS,
  tableError,
  tableParts,
  toTable,
} from '../tables.js';

const table = (heads, ...rows) => ({ columns: heads.map((text) => ({ text })), rows });
const cells = (...rows) =>
  rows.map((row) => row.map((cell) => ({ lines: [cell].flat().filter(Boolean) })));

describe('tableError', () => {
  it('accepts a table with headings, groups and an empty corner', () => {
    expect(tableError(table(['', 'Fee'], ['Law', '$10'], ['Engineering', ''], ['Civil', '$12']))).toBeNull();
  });

  it('says what is missing, and where', () => {
    expect(tableError(table(['Program'], ['Law']))).toMatch('at least 2 columns');
    expect(tableError(table(Array(MAX_TABLE_COLUMNS + 1).fill('A'), []))).toMatch('at most');
    expect(tableError(table(['Program', 'Fee', ' '], ['Law', '$10', '1']))).toBe('Column 3 needs a heading');
    expect(tableError(table(['Program', 'Fee'], ['Law', '$10'], ['', '$12']))).toBe(
      'Row 2 needs a name in its first column',
    );
    expect(tableError(table(['Program', 'Fee'], ['Law', '']))).toBe('Fill in at least one row');
  });
});

it('isTable only takes text, and no cells beyond the last column', () => {
  expect(isTable(table(['A', 'B'], ['1']))).toBe(true);
  for (const value of [
    '',
    [],
    { columns: [] },
    table(['A'], ['1', '2']),
    table(['A'], [1]),
    { columns: [null], rows: [] },
  ]) {
    expect(isTable(value)).toBe(false);
  }
});

describe('tableParts', () => {
  it('groups rows below those that have only a name, and leaves out blank ones', () => {
    const { columns, groups } = tableParts({
      columns: [{ text: 'Program' }, { text: 'Units required', short: 'Units' }, { text: 'Term' }],
      rows: [['Arts', '87.5', 'Fall'], ['', '', ''], ['Engineering', '', ''], ['Civil', 'n/a']],
    });
    expect(columns.map(({ label, isNumber }) => [label, isNumber])).toEqual([
      ['Program', false],
      ['Units', true],
      ['Term', false],
    ]);
    expect(groups.map(({ heading, rows }) => [heading, rows.map(({ name }) => name)])).toEqual([
      [null, ['Arts']],
      ['Engineering', ['Civil']],
    ]);
    expect(groups[1].rows[0].cells.map(({ text }) => text)).toEqual(['n/a', '']);
  });

  it('sees numbers with units, but not dates or texts', () => {
    const isNumber = (...values) =>
      tableParts(table(['A', 'B'], ...values.map((value) => ['x', value]))).columns[1].isNumber;
    expect(isNumber('$1,200.50', '-3', '–')).toBe(true);
    expect(isNumber('15%', '3-5')).toBe(true);
    expect(isNumber('1', 'November 1')).toBe(false);
    expect(isNumber('–', '')).toBe(false);
  });

  it('gives nothing for what is no table', () => {
    expect(tableParts('').groups).toEqual([]);
    expect(tableParts(undefined).groups).toEqual([]);
  });
});

describe('tables from elsewhere', () => {
  it('knows layout from data', () => {
    const names = ['Ann', 'Bo', 'Cy'];
    expect(isLayoutTable(cells([names, names]))).toBe(true); // one row
    expect(isLayoutTable(cells(['One'], ['Two']))).toBe(true); // one column
    expect(isLayoutTable(cells(['Board', 'Council'], [names, names]))).toBe(true);
    expect(isLayoutTable(cells(['', 'Fall'], ['Deadline', 'May 1']))).toBe(false);
    expect(isLayoutTable(cells(['A', 'B'], ['x', '1'], ['Group', ''], ['y', ['2', 'or 3']]))).toBe(false);
  });

  it('makes lists of short lines only', () => {
    expect(fitsList(['Ann', 'Bo'])).toBe(true);
    expect(fitsList(['Ann'])).toBe(false);
    expect(fitsList(['Ann', 'A sentence. '.repeat(12)])).toBe(false);
    expect(listClass(['Ann', 'Bo'], 2)).toBe('list-none list-columns-3');
    const long = ['How to set up a payment election for direct deposit'];
    expect(listClass(long, 2)).toBe('list-none list-columns-2');
    expect(listClass(long, 1)).toBe('');
  });

  it('takes the first row as headings, and fills up short rows', () => {
    expect(toTable(cells(['A', 'B'], ['', ''], ['x', ['1', '2']], ['Group']))).toEqual(
      table(['A', 'B'], ['x', '1 2'], ['Group', '']),
    );
  });
});

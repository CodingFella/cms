import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { TableField } from '@/components/fields/TableField';

const VALUE = {
  columns: [{ text: 'Program' }, { text: 'Units required to graduate', short: 'Units' }, { text: 'Term' }],
  rows: [['Arts', '175', 'Fall'], ['Law', '86', 'Spring']],
};

function setup(initial = VALUE) {
  const onChange = vi.fn();
  function Host() {
    const [value, setValue] = useState(initial);
    onChange.mockImplementation(setValue);
    return <TableField name="table" schema={{ label: 'Table' }} value={value} onChange={onChange} />;
  }
  render(<Host />);
  return () => onChange.mock.lastCall[0];
}
const cell = (name) => screen.getByRole('textbox', { name });
const click = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

describe('TableField', () => {
  it('names each cell by its row and column', () => {
    const last = setup();
    fireEvent.change(cell('Law, Term'), { target: { value: 'Summer' } });
    expect(last().rows[1]).toEqual(['Law', '86', 'Summer']);
    fireEvent.change(cell('Heading of column 3'), { target: { value: 'When' } });
    expect(last().columns[2]).toEqual({ text: 'When' });
    expect(cell('Law, When').value).toBe('Summer');
  });

  it('starts with a blank grid that is only stored once filled in', () => {
    const last = setup('');
    expect(screen.getAllByRole('textbox')).toHaveLength(12);
    fireEvent.change(cell('Name of row 1'), { target: { value: 'Arts' } });
    expect(last()).toEqual({
      columns: [{ text: '' }, { text: '' }, { text: '' }],
      rows: [['Arts', '', ''], ['', '', ''], ['', '', '']],
    });
  });

  it('goes down with Enter and up with Shift+Enter, adding a row at the end', async () => {
    const last = setup();
    cell('Arts, Term').focus();
    await act(async () => fireEvent.keyDown(document.activeElement, { key: 'Enter' }));
    expect(document.activeElement).toBe(cell('Law, Term'));
    await act(async () => fireEvent.keyDown(document.activeElement, { key: 'Enter' }));
    expect(last().rows).toHaveLength(3);
    expect(document.activeElement).toBe(cell('Row 3, Term'));
    await act(async () => fireEvent.keyDown(document.activeElement, { key: 'Enter', shiftKey: true }));
    expect(document.activeElement).toBe(cell('Law, Term'));
  });

  it('moves and removes columns with their cells and short names', async () => {
    const last = setup();
    await click('Options for Units required to graduate');
    await click('Move left');
    expect(last().columns.map(({ short }) => short)).toEqual(['Units', undefined, undefined]);
    expect(last().rows[0]).toEqual(['175', 'Arts', 'Fall']);
    await click('Options for Term');
    await click('Remove');
    expect(last().rows[1]).toEqual(['86', 'Law']);
    // Two columns are the least.
    await click('Options for Program');
    expect(screen.getByRole('button', { name: 'Remove' }).getAttribute('aria-disabled')).toBe('true');
  });

  it('adds a column, and moves and removes rows', async () => {
    const last = setup();
    await click('Add column');
    expect(last().rows[0]).toEqual(['Arts', '175', 'Fall', '']);
    expect(document.activeElement).toBe(cell('Heading of column 4'));
    await act(async () => fireEvent.keyDown(cell('Name of row 2'), { key: 'ArrowUp', altKey: true }));
    expect(last().rows.map(([name]) => name)).toEqual(['Law', 'Arts']);
  });

  it('spreads pasted cells, and leaves plain text to the cell', () => {
    const last = setup();
    const paste = (text) =>
      fireEvent.paste(cell('Law, Term'), {
        clipboardData: { getData: (type) => (type === 'text/plain' ? text : '') },
      });
    expect(paste('Summer')).toBe(true);
    expect(paste('a\tb\nc\td')).toBe(false);
    expect(last().rows).toEqual([['Arts', '175', 'Fall', ''], ['Law', '86', 'a', 'b'], ['', '', 'c', 'd']]);
  });

  it('offers a short name only for long headings, and forgets an empty one', () => {
    const last = setup();
    expect(screen.queryByLabelText('Term')).toBeNull();
    fireEvent.change(screen.getByLabelText('Units required to graduate'), { target: { value: '' } });
    expect(last().columns[1]).toEqual({ text: 'Units required to graduate' });
  });
});

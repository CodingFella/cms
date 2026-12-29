import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ArrayField } from '@/components/fields/ArrayField';

const schema = {
  type: 'list',
  label: 'Items',
  minItems: 1,
  maxItems: 4,
  of: {
    type: 'object',
    fields: {
      heading: { type: 'text', label: 'Heading' },
      open: { type: 'boolean', label: 'Open', default: false },
    },
  },
};

function List({ initial = ['One', 'Two', 'Three'], ...props }) {
  const [value, setValue] = useState(initial.map((heading) => ({ heading })));
  return <ArrayField name="items" schema={schema} value={value} onChange={setValue} {...props} />;
}

const row = (name) => screen.getByRole('button', { name });
const openRows = () =>
  screen
    .getAllByRole('button', { expanded: true })
    .map((button) => button.textContent);

describe('ArrayField', () => {
  it('labels its own controls when two lists have the same fields', () => {
    render(
      <>
        <List initial={['First']} />
        <List initial={['Second']} />
      </>,
    );
    fireEvent.click(row('First'));
    fireEvent.click(row('Second'));
    expect(screen.getAllByLabelText('Heading').map((input) => input.value)).toEqual(['First', 'Second']);
  });

  it('starts with every item closed', () => {
    render(<List />);
    expect(screen.queryByRole('button', { expanded: true })).toBeNull();
    expect(screen.queryByLabelText('Heading')).toBeNull();
  });

  it('opens one item at a time, and closes it again', () => {
    render(<List />);
    fireEvent.click(row('One'));
    fireEvent.click(row('Two'));
    expect(openRows()).toEqual(['Two']);
    expect(screen.getByLabelText('Heading').value).toBe('Two');
    fireEvent.click(row('Two'));
    expect(screen.queryByLabelText('Heading')).toBeNull();
  });

  it('opens a new item, until the list is full', () => {
    render(<List />);
    fireEvent.click(row('Add item'));
    expect(openRows()).toEqual(['Item 4']);
    expect(row('Add item').disabled).toBe(true);
  });

  it('keeps the same item open when an earlier one is deleted', () => {
    render(<List />);
    fireEvent.click(row('Three'));
    fireEvent.click(row('Delete One'));
    expect(openRows()).toEqual(['Three']);
    expect(screen.getByLabelText('Heading').value).toBe('Three');
  });

  it('opens nothing else when the open item is deleted', () => {
    render(<List />);
    fireEvent.click(row('Two'));
    fireEvent.click(row('Delete Two'));
    expect(screen.queryByRole('button', { expanded: true })).toBeNull();
  });

  it("can't delete below the minimum", () => {
    render(<List initial={['Only']} />);
    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
  });

  it('shows an error on the closed row, then on the control', () => {
    render(<List itemErrors={{ '1.heading': 'Too long' }} />);
    expect(screen.getByText('Heading: Too long').closest('[role="listitem"]').textContent).toContain('Two');
    fireEvent.click(row('Two'));
    expect(screen.queryByText('Heading: Too long')).toBeNull();
    expect(screen.getByText('Too long')).toBeTruthy();
  });
});

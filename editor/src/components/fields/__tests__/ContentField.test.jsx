import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import accordion from '../../../../../content-types/accordion/schema.json';
import buttons from '../../../../../content-types/buttons/schema.json';
import dataTable from '../../../../../content-types/data-table/schema.json';
import { PageDocumentContext } from '@/contexts/PageDocumentContext';
import { ArrayField } from '@/components/fields/ArrayField';
import { ContentField } from '@/components/fields/ContentField';

const api = vi.hoisted(() => vi.fn(async () => ({ data: [] })));
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const byName = {
  'data-table': { name: 'data-table', schema: dataTable },
  buttons: { name: 'buttons', schema: buttons },
};
const itemSchema = accordion.fields.items;
const schema = itemSchema.of.fields.body;
const table = { columns: [{ text: '' }, { text: 'Units' }], rows: [['Arts', '175']] };
const tableBlock = { type: 'data-table', fields: { title: 'Units needed', table } };

const onChange = vi.fn();
const content = () => onChange.mock.lastCall[0];
function Content({ initial, elsewhere, ...props }) {
  const [value, setValue] = useState(initial);
  return (
    <PageDocumentContext value={{ byName, isDragging: () => false }}>
      {elsewhere && <button onClick={() => setValue(elsewhere)}>Change</button>}
      <ContentField
        name="body"
        schema={schema}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        siblings={{ heading: { level: 'h2' } }}
        {...props}
      />
    </PageDocumentContext>
  );
}

const box = () => screen.getByLabelText('Content');
const paste = (html) =>
  fireEvent.paste(box(), {
    clipboardData: { getData: (type) => (type === 'text/html' ? html : ''), types: ['text/html'] },
  });

beforeEach(() => vi.clearAllMocks());

describe('ContentField', () => {
  it('shows text and blocks, and opening it changes nothing', async () => {
    render(<Content initial={[{ text: '<p>Before</p>' }, tableBlock, { text: '<p>After</p>' }]} />);
    expect(await screen.findByText('Units needed')).toBeTruthy();
    expect(box().textContent).toMatch(/Before.*After/s);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('takes HTML by itself as text', () => {
    render(<Content initial="<p>Old</p>" />);
    expect(box().textContent).toBe('Old');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('adds a block with its defaults, and takes it away again', async () => {
    render(<Content initial={[{ text: '<p>Text</p>' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add Block' }));
    fireEvent.click(await screen.findByRole('button', { name: /Buttons/ }));
    await waitFor(() => expect(content()).toHaveLength(2));
    expect(content()[0]).toEqual({ text: '<p>Text</p>' });
    expect(content()[1].type).toBe('buttons');

    fireEvent.click(await screen.findByRole('button', { name: /^Options for Buttons/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(content()).toEqual([{ text: '<p>Text</p>' }]));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(content()).toHaveLength(2));
  });

  it('makes a pasted table a block', async () => {
    render(<Content initial={[]} />);
    paste('<table><tr><th>College</th><th>Units</th></tr><tr><td>Arts</td><td>175</td></tr><tr><td>Business</td><td>180</td></tr></table>');
    await waitFor(() => expect(content()[0]?.type).toBe('data-table'));
    expect(content()[0].fields.table.rows).toEqual([['Arts', '175'], ['Business', '180']]);
  });

  it('shows what is wrong with a block once it is left', async () => {
    const itemErrors = { '0.title': 'Required field is missing' };
    render(<Content initial={[{ ...tableBlock, fields: { table } }]} itemErrors={itemErrors} />);
    expect(await screen.findByText(/1 error/)).toBeTruthy();
  });

  it('follows a value that was changed elsewhere, but not the same one', async () => {
    const list = (role) => [{ text: `<ul class="list-none"${role}><li><p>One</p></li></ul>` }];
    const change = () => fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    const { rerender } = render(<Content initial={list('')} elsewhere={list(' role="list"')} />);
    const before = box();
    change(); // as the server writes it
    expect(box()).toBe(before);
    rerender(<Content elsewhere={[{ text: '<p>Two</p>' }]} />);
    change();
    await waitFor(() => expect(box().textContent).toBe('Two'));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('in a list', () => {
  function List({ initial, errors }) {
    const [value, setValue] = useState(initial);
    return (
      <PageDocumentContext value={{ byName, isDragging: () => false }}>
        <ArrayField name="items" schema={itemSchema} value={value} onChange={(next) => {
            onChange(next);
            setValue(next);
          }}
          itemErrors={errors}
        />
      </PageDocumentContext>
    );
  }
  const heading = { text: 'Item', level: 'h2' };

  it('keeps headings below the one of the item', async () => {
    render(<List initial={[{ heading, body: [{ text: '<h3>Part</h3><p>Text</p>' }] }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Item' }));
    expect(box().querySelector('h3').textContent).toBe('Part');
    fireEvent.click(screen.getByRole('button', { name: 'H3' }));
    await waitFor(() => expect(box().querySelector('h4')?.textContent).toBe('Part'));
    expect(content()[0].body).toEqual([{ text: '<h4>Part</h4><p>Text</p>' }]);
  });

  it('names the field of an error inside of a closed item', () => {
    render(<List initial={[{ heading, body: [tableBlock] }]} errors={{ '0.body.0.title': 'Too long' }} />);
    expect(screen.getByText('Content, title: Too long')).toBeTruthy();
  });
});

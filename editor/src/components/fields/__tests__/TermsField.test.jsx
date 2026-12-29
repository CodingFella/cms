// editor/src/components/fields/__tests__/TermsField.test.jsx

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FieldRenderer } from '@/components/fields/FieldRenderer';

const api = vi.fn();
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const TERMS = [
  { id: 't1', name: 'Ethics', parent_id: null },
  { id: 't2', name: 'AI ethics', parent_id: 't1' },
  { id: 't3', name: 'Law', parent_id: null },
];
let canAdd;

beforeEach(() => {
  canAdd = false;
  api.mockReset();
  api.mockImplementation(async (url, { method, body } = {}) =>
    method === 'POST'
      ? { data: { id: 'new', ...body } }
      : { data: TERMS, taxonomy: { name: 'topics', canAdd } },
  );
});

async function show(props = {}) {
  const onChange = vi.fn();
  render(
    <FieldRenderer
      name="topics"
      schema={{ type: 'terms', taxonomy: 'topics', label: 'Topics', ...props.schema }}
      value={props.value}
      onChange={onChange}
    />,
  );
  const input = screen.queryByRole('combobox', { name: 'Topics' });
  if (input) fireEvent.click(input);
  await waitFor(() => {
    expect(screen.queryByText('...')).toBeNull();
    expect(screen.queryByText('Loading...')).toBeNull();
  });
  return { onChange, input };
}
const options = () => screen.queryAllByRole('option').map((o) => o.textContent);

describe('TermsField', () => {
  it('shows terms with those above them, and picks one by keyboard', async () => {
    const { onChange, input } = await show({ value: ['t3'] });
    expect(options()).toEqual(['Ethics', 'Ethics > AI ethics']);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBe(screen.getAllByRole('option')[1].id);
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(['t3', 't2']));
  });

  it('only offers to add a term to those who may', async () => {
    const { input } = await show();
    fireEvent.change(input, { target: { value: 'Robots' } });
    expect(options()).toEqual([]);
  });

  it('adds the typed term', async () => {
    canAdd = true;
    const { onChange, input } = await show();
    fireEvent.change(input, { target: { value: 'Robots' } });
    expect(options()).toEqual(['Add "Robots"']);
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(['new']));
  });

  it('removes terms and puts one first', async () => {
    const { onChange } = await show({ value: ['t1', 't3'], schema: { ordered: true } });
    fireEvent.click(screen.getByRole('button', { name: 'Put Law first' }));
    expect(onChange).toHaveBeenLastCalledWith(['t3', 't1']);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ethics' }));
    expect(onChange).toHaveBeenLastCalledWith(['t3']);
  });

  it('stops at the maximum', async () => {
    const { input } = await show({ value: ['t1'], schema: { maxItems: 1 } });
    expect(input).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove Ethics' })).toBeDefined();
  });
});

import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ChoicesField } from '../ChoicesField';

const schema = { type: 'choices', label: 'Show', values: ['year', 'job', 'email'], labels: { year: 'Class year' }, default: ['job'] };

it('turns single options on and off, in the order of the schema', () => {
  const onChange = vi.fn();
  const { rerender } = render(<ChoicesField name="show" schema={schema} onChange={onChange} />);
  expect(screen.getByRole('group', { name: 'Show' })).toBeTruthy();
  expect(screen.getByRole('switch', { name: 'job' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByRole('switch', { name: 'Class year' }));
  expect(onChange).toHaveBeenLastCalledWith(['year', 'job']);
  rerender(<ChoicesField name="show" schema={schema} value={[]} onChange={onChange} />);
  expect(screen.getByRole('switch', { name: 'job' }).getAttribute('aria-checked')).toBe('false');
});

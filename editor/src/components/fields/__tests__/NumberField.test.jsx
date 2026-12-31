import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NumberField } from '@/components/fields/NumberField';

it.each([
  [{ min: 0, max: 100 }, 'Minimum 0. Maximum 100.'],
  [{ max: 45 }, 'Maximum 45.'],
  [{}, undefined],
])('says which numbers it takes: %j', (limits, text) => {
  render(<NumberField name="n" schema={{ label: 'How many', ...limits }} onChange={() => {}} />);
  expect(screen.queryByText(/^(Minimum|Maximum)/)?.textContent).toBe(text);
});

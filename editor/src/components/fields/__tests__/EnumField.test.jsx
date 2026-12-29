// editor/src/components/fields/__tests__/EnumField.test.jsx

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ctaBand from '../../../../../content-types/cta-band/schema.json';
import { FieldRenderer } from '@/components/fields/FieldRenderer';

describe('EnumField', () => {
  // Regression: the control read `options`, but schemas (and the server's
  // validation) use `values`, so every enum dropdown was empty.
  it("offers the schema's values and reports the picked one", () => {
    const onChange = vi.fn();
    render(
      <FieldRenderer
        name="background"
        schema={ctaBand.fields.background}
        value="brand"
        onChange={onChange}
      />,
    );

    const select = screen.getByLabelText('Background');
    expect([...select.options].map((o) => o.value)).toEqual(['', 'light', 'dark', 'brand']);
    expect(select.value).toBe('brand');

    fireEvent.change(select, { target: { value: 'dark' } });
    expect(onChange).toHaveBeenCalledWith('dark');
  });
});

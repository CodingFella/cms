// editor/src/components/fields/__tests__/EnumField.test.jsx

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import cards from '../../../../../content-types/cards/schema.json';
import ctaBand from '../../../../../content-types/cta-band/schema.json';
import page from '../../../../../content-types/page/schema.json';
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
    expect([...select.options].map((o) => o.value)).toEqual(ctaBand.fields.background.values);
    expect(select.value).toBe('brand');

    fireEvent.change(select, { target: { value: 'dark' } });
    expect(onChange).toHaveBeenCalledWith('dark');
  });

  it('shows the default for content saved before the setting existed', () => {
    render(<FieldRenderer name="style" schema={cards.fields.style} onChange={vi.fn()} />);
    const select = screen.getByLabelText('Style');
    const { values, labels } = cards.fields.style;
    expect(select.value).toBe('boxed');
    expect([...select.options].map((o) => o.text)).toEqual(values.map((value) => labels[value]));
  });

  it('can be left empty without a default', () => {
    render(<FieldRenderer name="sidebarType" schema={page.fields.sidebarType} onChange={vi.fn()} />);
    expect(screen.getByLabelText('Sidebar').value).toBe('');
  });
});

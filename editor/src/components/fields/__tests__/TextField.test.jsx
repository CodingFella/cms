// editor/src/components/fields/__tests__/TextField.test.jsx

import { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TextField } from '@/components/fields/TextField';

function Editable() {
  const [value, setValue] = useState('One');
  return <TextField name="line" schema={{ label: 'Line' }} value={value} onChange={setValue} />;
}

describe('TextField', () => {
  it('wraps long text but takes no line breaks', () => {
    render(<Editable />);
    const control = screen.getByLabelText('Line');

    // fireEvent returns false when the default action was prevented.
    expect(fireEvent.keyDown(control, { key: 'Enter' })).toBe(false);
    expect(fireEvent.keyDown(control, { key: 'Enter', isComposing: true })).toBe(true);

    fireEvent.change(control, { target: { value: 'One\ntwo' } });
    expect(control.value).toBe('One two');
  });
});

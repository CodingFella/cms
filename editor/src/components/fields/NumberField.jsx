// editor/src/components/fields/NumberField.jsx

import { useId } from 'react';
import { Field } from './Field';
import { inputClass } from './styles';

/**
 * NumberField - numeric input with optional min/max from schema.
 */
export function NumberField({ name, schema, value = '', onChange, error }) {
  const { min, max } = schema;
  const fieldId = useId();

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} error={error}>
      <input
        id={fieldId}
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const v = e.target.value;
          // Store as number, or empty string when cleared
          onChange(v === '' ? '' : Number(v));
        }}
        className={inputClass(error)}
      />
      {(min !== undefined || max !== undefined) && (
        <p className="text-xs text-ink-muted">
          {min !== undefined && `Min: ${min}`}
          {min !== undefined && max !== undefined && ' · '}
          {max !== undefined && `Max: ${max}`}
        </p>
      )}
    </Field>
  );
}

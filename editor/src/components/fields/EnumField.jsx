// editor/src/components/fields/EnumField.jsx

import { useId } from 'react';
import { Field } from './Field';
import { SelectInput } from './SelectInput';

/**
 * EnumField - dropdown for a fixed set of values.
 *
 * Schema shape: { values: ['a', 'b'], labels: { a: 'Label A', b: 'Label B' } }
 * `values` is the key the server validates against. `labels` is optional;
 * falls back to the raw value.
 * With a `default`, content without a value shows that one, as the site does,
 * and there is nothing to leave empty.
 */
export function EnumField({ name, schema, value, onChange, error }) {
  const { values = [], labels = {} } = schema;
  const fieldId = useId();

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} error={error}>
      <SelectInput
        id={fieldId}
        value={value || schema.default || ''}
        onChange={(e) => onChange(e.target.value)}
        error={error}
      >
        {!schema.default && <option value="">Select...</option>}
        {values.map((v) => (
          <option key={v} value={v}>
            {labels[v] || v}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}

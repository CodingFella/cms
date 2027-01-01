// editor/src/components/fields/ChoicesField.jsx

import { useId } from 'react';
import { BooleanField } from './BooleanField';
import { Field } from './Field';

/**
 * ChoicesField - a switch for each of a fixed set of values, of which any number can be on.
 *
 * Schema shape: that of EnumField, but the `default` is a list. The value is a list
 * too, always in the order of the schema.
 */
export function ChoicesField({ name, schema, value, onChange, error }) {
  const { values = [], labels = {} } = schema;
  const labelId = useId();
  const chosen = Array.isArray(value) ? value : schema.default || [];

  return (
    <Field schema={schema} name={name} labelId={labelId} error={error}>
      <div
        role="group"
        aria-labelledby={labelId}
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-2.5 pt-1"
      >
        {values.map((option) => (
          <BooleanField
            key={option}
            name={option}
            schema={{ label: labels[option] || option }}
            value={chosen.includes(option)}
            onChange={(on) => onChange(values.filter((v) => (v === option ? on : chosen.includes(v))))}
          />
        ))}
      </div>
    </Field>
  );
}

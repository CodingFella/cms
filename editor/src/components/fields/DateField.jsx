// editor/src/components/fields/DateField.jsx

import { useId } from 'react';
import { Field } from './Field';
import { inputClass } from './styles';

/**
 * DateField - native date input.
 */
export function DateField({ name, schema, value = '', onChange, error }) {
  const fieldId = useId();

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} error={error}>
      <input
        id={fieldId}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass(error)}
      />
    </Field>
  );
}

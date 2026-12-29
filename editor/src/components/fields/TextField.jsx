// editor/src/components/fields/TextField.jsx

import { useId } from 'react';
import { Field } from './Field';
import { inputClass } from './styles';

/**
 * TextField - single-line text input.
 *
 * @param {string}   name      - Field key (for id/label association)
 * @param {Object}   schema    - Field schema: { label, description, required, maxLength }
 * @param {string}   value     - Current value
 * @param {Function} onChange  - (newValue) => void
 * @param {string}   error     - Validation error message (shown after save attempt)
 */
export function TextField({ name, schema, value = '', onChange, error }) {
  const fieldId = useId();

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} length={value.length} error={error}>
      <input
        id={fieldId}
        type="text"
        value={value}
        maxLength={schema.maxLength}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass(error)}
      />
    </Field>
  );
}

// editor/src/components/fields/TextArea.jsx

import { useId } from 'react';
import { Field } from './Field';
import { controlClass } from './styles';

/**
 * TextArea - multi-line plain text input for longText fields.
 */
export function TextArea({ name, schema, value = '', onChange, error }) {
  const fieldId = useId();

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} length={value.length} error={error}>
      <textarea
        id={fieldId}
        value={value}
        maxLength={schema.maxLength}
        rows={4}
        onChange={(e) => onChange(e.target.value)}
        className={`${controlClass(error)} resize-y px-3.75 py-2 outline-none`}
      />
    </Field>
  );
}

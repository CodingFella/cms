// editor/src/components/fields/TextArea.jsx

import { useId } from 'react';
import { Field } from './Field';
import { GrowingTextarea } from './GrowingTextarea';

/**
 * TextArea - multi-line plain text input for longText fields, four lines or more.
 */
export function TextArea({ name, schema, value = '', onChange, error }) {
  const fieldId = useId();

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} length={value.length} error={error}>
      <GrowingTextarea
        id={fieldId}
        value={value}
        maxLength={schema.maxLength}
        onChange={onChange}
        error={error}
        className="min-h-25"
      />
    </Field>
  );
}

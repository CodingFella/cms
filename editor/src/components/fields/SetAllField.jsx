// editor/src/components/fields/SetAllField.jsx

import { useState, useId } from 'react';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Field } from './Field';
import { SelectInput } from './SelectInput';

/**
 * SetAllField - gives every item of a list the same option. It holds nothing
 * itself: it shows what the items have, or "Mixed", and asks before changing any.
 *
 * @param {string}   name
 * @param {Object}   schema     - The items' enum field
 * @param {string}   itemsLabel - The list's label, e.g. "Buttons"
 * @param {string[]} values     - Each item's option
 * @param {Function} onChange   - (value) => void, for all items
 */
export function SetAllField({ name, schema, itemsLabel, values, onChange }) {
  const [pending, setPending] = useState(null);
  const fieldId = useId();
  const labelOf = (value) => schema.labels?.[value] || value;
  const current = values.every((value) => value === values[0]) ? values[0] : '';

  // How many of each other option would be lost, e.g. "2 Primary, 1 Tertiary"
  const changing = schema.values
    .filter((value) => value !== pending)
    .map((value) => [value, values.filter((v) => v === value).length])
    .filter(([, count]) => count > 0);

  return (
    <Field schema={{ label: `${schema.label} for all` }} name={name} htmlFor={fieldId}>
      <SelectInput id={fieldId} value={current} onChange={(e) => setPending(e.target.value)}>
        {current === '' && (
          <option value="" disabled>
            Mixed
          </option>
        )}
        {schema.values.map((value) => (
          <option key={value} value={value}>
            {labelOf(value)}
          </option>
        ))}
      </SelectInput>

      {pending && (
        <ConfirmDialog
          title={`Make all ${values.length} ${itemsLabel.toLowerCase()} ${labelOf(pending)}?`}
          confirmLabel="Change all"
          onConfirm={() => {
            onChange(pending);
            setPending(null);
          }}
          onCancel={() => setPending(null)}
        >
          <p className="text-ink-muted">
            This replaces what you selected for{' '}
            {changing.map(([value, count]) => `${count} ${labelOf(value)}`).join(' and ')}.
          </p>
        </ConfirmDialog>
      )}
    </Field>
  );
}

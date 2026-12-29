// editor/src/components/fields/ReferenceField.jsx

import { useState, useEffect } from 'react';
import { useApi } from '@/hooks/useApi';
import { Field } from './Field';
import { SelectInput } from './SelectInput';

/**
 * ReferenceField — a dropdown for selecting another entry by ID.
 *
 * Fetches all entries of the schema's `to` type and renders them as options.
 * Stores the selected entry's ID as the value (references hold IDs, not names).
 *
 * @param {{ name: string, schema: Object, value?: string, onChange: Function, error?: string }} props
 *   schema: { label, description, required, to, placeholder } — placeholder
 *   overrides the empty option's "Select {to}..." text.
 */
export function ReferenceField({ name, schema, value = '', onChange, error }) {
  const api = useApi();
  const { to, placeholder } = schema;
  const fieldId = `field-${name}`;

  const [options, setOptions] = useState([]);
  // Start loading only when there's a type to fetch; avoids a setState-in-effect
  // just to flip it back off.
  const [loading, setLoading] = useState(!!to);

  useEffect(() => {
    if (!to) return;
    async function load() {
      setLoading(true);
      try {
        const data = await api(`/editor/entries/${to}`);
        setOptions(data.data || []);
      } catch (err) {
        console.error(`Failed to load ${to} entries:`, err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [to, api]);

  // Pick the best display label for an option entry:
  // its display.title field, or a common name field, or the ID.
  function optionLabel(entry) {
    return (
      entry.fields?.name ||
      entry.fields?.title ||
      entry.slug ||
      entry.id
    );
  }

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} error={error}>
      <SelectInput
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={loading}
        error={error}
      >
        <option value="">
          {loading ? 'Loading...' : placeholder || `Select ${to}...`}
        </option>
        {options.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {optionLabel(entry)}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}

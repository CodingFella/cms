// editor/src/components/fields/ReferenceField.jsx

import { useState, useEffect, useId } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { EntryPicker } from './EntryPicker';
import { Field } from './Field';
import { SectionField } from './SectionField';
import { SelectInput } from './SelectInput';

const NO_PAGES = {};

/**
 * ReferenceField - picks another entry. Stores its ID, or '' for none.
 * There are few layouts, so those are in a dropdown. Pages are picked in the page
 * tree, because their titles repeat. The rest is found by title.
 *
 * @param {{ name: string, schema: Object, value?: string, onChange: Function, error?: string }} props
 *   schema: { label, description, required, to, placeholder }
 */
export function ReferenceField(props) {
  const { schema, value, onChange } = props;
  if (schema.to === 'layout') return <ReferenceSelect {...props} />;
  if (schema.to === 'page') return <PageReference {...props} />;
  return (
    <EntryPicker
      {...props}
      type={schema.to}
      value={value ? [value] : []}
      max={1}
      onChange={([id]) => onChange(id || '')}
    />
  );
}

/** A page, from the tree that EditorLayout has loaded. */
function PageReference(props) {
  const { pageMap = NO_PAGES } = useOutletContext() ?? {};
  return <SectionField {...props} pageMap={pageMap} />;
}

/**
 * ReferenceListField - the same for a list whose items are just one reference,
 * such as the authors of a story: [{ person: id }].
 *
 * @param {Object} props - As for ArrayField
 * @param {string} props.itemField - The reference in each item, e.g. 'person'
 */
export function ReferenceListField({ itemField, schema, value, onChange, ...props }) {
  const items = Array.isArray(value) ? value : [];
  const { to, placeholder } = schema.of.fields[itemField];
  return (
    <EntryPicker
      {...props}
      schema={{ placeholder, ...schema }}
      type={to}
      value={items.map((item) => item[itemField]).filter(Boolean)}
      max={schema.maxItems}
      onChange={(ids) => onChange(ids.map((id) => ({ [itemField]: id })))}
    />
  );
}

/** All entries of a type in a dropdown. */
function ReferenceSelect({ name, schema, value = '', onChange, error }) {
  const api = useApi();
  const { to, placeholder } = schema;
  const fieldId = useId();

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

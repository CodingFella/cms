// editor/src/components/blocks/EntryCard.jsx

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import Button from '@/components/Button';
import BlockCard from '@/components/blocks/BlockCard';
import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { getDisplayTitle } from '@/utils/displayTitle';

/** A field's message, or the first one inside it ("items.1.heading"). */
function fieldError(errors, name) {
  const key = Object.keys(errors).find((k) => k === name || k.startsWith(`${name}.`));
  if (!key || key === name) return errors[name];
  const [index, ...path] = key.slice(name.length + 1).split('.');
  return `Item ${Number(index) + 1}, ${path.join(' ')}: ${errors[key]}`;
}

/**
 * EntryCard — renders any entry's fields (page or block) as an editable card
 * with per-entry save. Pages and blocks share this UI.
 *
 * @param {Object}   entry          - The entry (page or block)
 * @param {Object}   schema         - The entry's content type schema
 * @param {string}   name           - Card title ("Page", "Hero", etc.)
 * @param {string}   saveType       - URL type segment for PUT (e.g. "page", "block")
 * @param {string[]} excludeFields  - Field names to hide (e.g. ['body', 'parent'])
 * @param {boolean}  defaultExpanded
 * @param {boolean}  [expanded]     - With `onExpandedChange`: see BlockCard
 * @param {Function} [onExpandedChange]
 * @param {number}   [number]       - 1-based position in the composition
 * @param {boolean}  isPartOfLayout - Marks the card as coming from the layout
 * @param {Object}   [fields]       - Unsaved field values, when the parent holds
 *   them. With `onFieldsChange`, the card has no Save button of its own.
 * @param {Function} [onFieldsChange] - (fields) => void
 * @param {Object}   [errors]       - Messages by field name or dotted path
 * @param {Function} onSaved        - (id, updatedEntry) => void
 * @param {Function} onDelete
 * @param {Object}   drag           - Opt-in drag-to-reorder props (see BlockCard)
 */
export default function EntryCard({
  entry,
  schema,
  name,
  number,
  saveType,
  excludeFields = [],
  defaultExpanded = false,
  expanded,
  onExpandedChange,
  isPartOfLayout = false,
  fields: controlledFields,
  onFieldsChange,
  errors = {},
  onSaved,
  onDelete,
  drag,
}) {
  const api = useApi();
  const [ownFields, setFields] = useState(entry.fields || {});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Reset the editable draft when a different entry is shown (after save or
  // navigation). React's "adjust state during render" pattern — no effect needed.
  const [shownEntry, setShownEntry] = useState(entry);
  if (entry !== shownEntry) {
    setShownEntry(entry);
    setFields(entry.fields || {});
    setDirty(false);
  }

  const controlled = !!onFieldsChange;
  const fields = controlled ? controlledFields : ownFields;

  // The header label is DERIVED from the entry's own content (see
  // utils/displayTitle) — blocks store no separate title field, so every field
  // stays editable in the body and the header follows what you type there.
  const title = getDisplayTitle(schema, fields);
  const editableFields = schema
    ? Object.entries(schema.fields).filter(([n]) => !excludeFields.includes(n))
    : [];

  function handleChange(fieldName, value) {
    if (controlled) {
      onFieldsChange({ ...fields, [fieldName]: value });
      return;
    }
    setFields((prev) => ({ ...prev, [fieldName]: value }));
    setDirty(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const data = await api(`/editor/entries/${saveType}/${entry.id}`, {
        method: 'PUT',
        body: { fields },
      });
      setDirty(false);
      onSaved?.(entry.id, data.data);
    } catch (err) {
      console.error('Save failed:', err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <BlockCard
      entry={entry}
      name={name}
      title={title}
      number={number}
      defaultExpanded={defaultExpanded}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      isPartOfLayout={isPartOfLayout}
      onDelete={onDelete}
      drag={drag}
    >
      <div className="flex flex-col gap-5">
        {schema ? (
          editableFields.map(([fieldName, fieldSchema]) => (
            <FieldRenderer
              key={fieldName}
              name={fieldName}
              schema={fieldSchema}
              value={fields[fieldName] ?? ''}
              onChange={(val) => handleChange(fieldName, val)}
              error={fieldError(errors, fieldName)}
            />
          ))
        ) : (
          <p className="text-ink-muted">Schema not found.</p>
        )}

        {!controlled && (
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={!dirty || saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        )}
      </div>
    </BlockCard>
  );
}
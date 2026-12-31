// editor/src/components/blocks/EntryCard.jsx

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import Button from '@/components/Button';
import BlockCard from '@/components/blocks/BlockCard';
import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { getDisplayTitle } from '@/utils/displayTitle';
import { fieldError, nestedErrors } from '@/utils/fieldErrors';
import { withValue } from '../../../../server/src/content.js';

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
 * @param {Object}   [fields]       - Unsaved field values, when the parent holds
 *   them. With `onFieldsChange`, the card has no Save button of its own.
 * @param {Function} [onFieldsChange] - (fields) => void
 * @param {Object}   [errors]       - Messages by field name or dotted path
 * @param {Function} [errorsOf]     - (fields, dirty) => errors, instead of `errors`, for a
 *   card that holds its own fields
 * @param {Function} [eventsFor]    - (errors) => events of BlockCard, with `errorsOf`
 * @param {Function} onSaved        - (id, updatedEntry) => void
 * Other props (handle, events, onMove, rowRef, dragging, dropEdge, flat) are those of BlockCard.
 */
export default function EntryCard({
  entry,
  schema,
  name,
  saveType,
  excludeFields = [],
  defaultExpanded = false,
  expanded,
  onExpandedChange,
  fields: controlledFields,
  onFieldsChange,
  errors: givenErrors = {},
  errorsOf,
  eventsFor,
  onSaved,
  ...cardProps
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
  const errors = errorsOf ? errorsOf(fields, dirty) : givenErrors;

  // The header label is DERIVED from the entry's own content (see
  // utils/displayTitle) — blocks store no separate title field, so every field
  // stays editable in the body and the header follows what you type there.
  const title = getDisplayTitle(schema, fields);
  const editableFields = schema
    ? Object.entries(schema.fields).filter(([n]) => !excludeFields.includes(n))
    : [];

  function handleChange(fieldName, value) {
    if (controlled) {
      onFieldsChange(withValue(schema.fields, fields, fieldName, value));
      return;
    }
    setFields((prev) => withValue(schema.fields, prev, fieldName, value));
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
      name={name}
      title={title}
      defaultExpanded={defaultExpanded}
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      errorCount={Object.keys(errors).length}
      events={eventsFor?.(errors)}
      {...cardProps}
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
              itemErrors={nestedErrors(errors, fieldName)}
              siblings={fields}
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
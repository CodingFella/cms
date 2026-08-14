// editor/src/components/blocks/EntryCard.jsx

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import BlockCard from '@/components/blocks/BlockCard';
import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { getDisplayTitle } from '@/utils/displayTitle';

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
 * @param {boolean}  isPartOfLayout - Marks the card with the layout icon
 * @param {Function} onSaved        - (id, updatedEntry) => void
 * @param {Function} onDelete
 * @param {Object}   drag           - Opt-in drag-to-reorder props (see BlockCard)
 */
export default function EntryCard({
  entry,
  schema,
  name,
  saveType,
  excludeFields = [],
  defaultExpanded = false,
  isPartOfLayout = false,
  onSaved,
  onDelete,
  drag,
}) {
  const api = useApi();
  const [fields, setFields] = useState(entry.fields || {});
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

  // The header label is DERIVED from the entry's own content (see
  // utils/displayTitle) — blocks store no separate title field, so every field
  // stays editable in the body and the header follows what you type there.
  const title = getDisplayTitle(schema, fields);
  const editableFields = schema
    ? Object.entries(schema.fields).filter(([n]) => !excludeFields.includes(n))
    : [];

  function handleChange(fieldName, value) {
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
      defaultExpanded={defaultExpanded}
      isPartOfLayout={isPartOfLayout}
      onDelete={onDelete}
      drag={drag}
    >
      <div className="flex flex-col gap-6 w-full max-w-162.5 mx-auto py-4">
        {schema ? (
          editableFields.map(([fieldName, fieldSchema]) => (
            <FieldRenderer
              key={fieldName}
              name={fieldName}
              schema={fieldSchema}
              value={fields[fieldName] ?? ''}
              onChange={(val) => handleChange(fieldName, val)}
            />
          ))
        ) : (
          <p className="text-gray-400 text-sm">Schema not found.</p>
        )}

        <div className="flex justify-end">
          <button
            onClick={handleSave}
            disabled={!dirty || saving}
            className={`px-4 py-1.5 rounded text-sm font-medium
              ${dirty && !saving
                ? 'bg-bronco-red text-white cursor-pointer hover:opacity-90'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </BlockCard>
  );
}
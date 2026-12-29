// editor/src/components/types/FormPreview.jsx

import { useState } from 'react';
import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { toSchema } from '@/utils/typeDraft';

/**
 * FormPreview - the form editors will fill in, built from the unsaved fields
 * with the real controls. What is typed here goes nowhere.
 *
 * @param {Object} draft - See utils/typeDraft
 */
export default function FormPreview({ draft }) {
  const [values, setValues] = useState({});
  const schemas = Object.values(toSchema({ ...draft, fields: draft.fields.map((f) => ({ ...f, key: f.id })) }).fields);

  return (
    <section aria-label="Form preview">
      <h2 className="mb-5 text-ink-muted">What editors will see</h2>
      {draft.fields.length === 0 && (
        <p className="rounded border border-dashed border-line-strong p-5 text-center text-ink-muted">
          The form builds up here as you add fields.
        </p>
      )}
      <div className="flex flex-col gap-5">
        {draft.fields.map(({ id, def }, i) => {
          const schema = { ...schemas[i], label: def.label || 'Untitled field' };
          return def.type === 'composition' ? (
            <div key={id} className="flex flex-col gap-1.25">
              <span>{schema.label}</span>
              <p className="rounded border border-dashed border-line-strong p-5 text-center text-ink-muted">
                Blocks go here
              </p>
            </div>
          ) : (
            <FieldRenderer
              // The rich text editor reads its allowed tags once, when it mounts.
              key={`${id} ${def.allowedTags || ''} ${def.textStyles || ''}`}
              name={`preview-${id}`}
              schema={schema}
              value={values[id] ?? ''}
              onChange={(value) => setValues((prev) => ({ ...prev, [id]: value }))}
            />
          );
        })}
      </div>
    </section>
  );
}

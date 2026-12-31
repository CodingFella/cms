// editor/src/components/types/FormPreview.jsx

import { FieldRenderer } from '@/components/fields/FieldRenderer';

/**
 * FormPreview - the form editors will fill in, built from the unsaved fields
 * with the real controls. What is typed here shows in the preview and is never saved.
 *
 * @param {Array}   fields     - Draft fields, see utils/typeDraft
 * @param {Object}  sample     - From useTypeSample
 * @param {boolean} [canReset]
 */
export default function FormPreview({ fields, sample, canReset }) {
  return (
    <section aria-label="Form preview">
      <div className="mb-5 flex justify-between gap-3 text-ink-muted">
        <h2>What editors will see</h2>
        {canReset && fields.length > 0 && (
          <button type="button" onClick={sample.reset} className="underline hover:text-ink">
            Reset
          </button>
        )}
      </div>
      {fields.length === 0 && (
        <p className="rounded border border-dashed border-line-strong p-5 text-center text-ink-muted">
          The form builds up here as you add fields.
        </p>
      )}
      <div className="flex flex-col gap-5">
        {fields.map(({ id, def }) => {
          const schema = sample.schema[id];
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
              // After a reset, a list has no open item.
              key={`${id} ${def.allowedTags || ''} ${def.textStyles || ''} ${def.allowedTypes || ''} ${sample.resets}`}
              name={`preview-${id}`}
              schema={schema}
              value={sample.values[id]}
              onChange={(value) => sample.change(id, value)}
              siblings={sample.values}
            />
          );
        })}
      </div>
    </section>
  );
}

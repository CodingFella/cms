// editor/src/components/fields/Field.jsx

import { limitsText } from '@/utils/limits';

/**
 * How many items a list takes, or null if it takes any number. That a list needs an
 * item isn't worth a word where there is no maximum.
 */
function limitsOf({ type, minItems, maxItems }) {
  if (type !== 'list' || !(maxItems || minItems > 1)) return null;
  return limitsText(minItems || undefined, maxItems || undefined);
}

/**
 * Field - the frame around a control: label, limits of a list, help text, counter
 * and error.
 *
 * @param {Object}    schema     - Field schema: { label, description, required, maxLength },
 *   and for a list also { minItems, maxItems }
 * @param {string}    name       - Field key; the label's fallback text
 * @param {string}    [htmlFor]  - Id of the control the label points at
 * @param {string}    [labelId]  - Set instead of `htmlFor` when the control is
 *   labelled by reference (contenteditable has no native label support)
 * @param {number}    [length]   - Current text length; shown against maxLength
 * @param {string}    [error]
 * @param {ReactNode} children   - The control
 */
export function Field({ schema, name, htmlFor, labelId, length, error, children }) {
  const { label, description, required, maxLength } = schema;
  const Label = htmlFor ? 'label' : 'span';
  const limits = limitsOf(schema);
  const counted = maxLength && length !== undefined;

  return (
    <div className="flex w-full flex-col gap-1.25">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <Label id={labelId} htmlFor={htmlFor}>
          {label || name}
          {required && <span className="text-danger"> *</span>}
        </Label>
        {limits && <span className="text-xs text-ink-muted">{limits}</span>}
      </div>

      {children}

      {(description || counted) && (
        <div className="flex justify-between gap-4 text-xs text-ink-muted">
          <p>{description}</p>
          {counted && (
            <p className="shrink-0 tabular-nums">
              {length} / {maxLength}
            </p>
          )}
        </div>
      )}

      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

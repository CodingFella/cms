// editor/src/components/fields/BooleanField.jsx

import { useId } from 'react';

/**
 * BooleanField - toggle switch for true/false values.
 */
export function BooleanField({ name, schema, value = false, onChange, error, disabled }) {
  const { label, description } = schema;
  const fieldId = useId();

  return (
    <div className="flex w-full flex-col gap-1.25">
      <div className="flex items-center gap-2.5">
        <button
          id={fieldId}
          type="button"
          role="switch"
          aria-checked={!!value}
          disabled={disabled}
          onClick={() => onChange(!value)}
          className={`relative h-5 w-8.5 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50
            ${value ? 'bg-ink' : 'bg-line-strong'}`}
        >
          <span
            className={`absolute left-0.5 top-0.5 size-4 rounded-full bg-white transition-transform
              ${value ? 'translate-x-3.5' : 'translate-x-0'}`}
          />
        </button>
        <label htmlFor={fieldId}>{label || name}</label>
      </div>

      {description && <p className="text-xs text-ink-muted">{description}</p>}
      {error && <p className="text-xs text-danger-ink">{error}</p>}
    </div>
  );
}

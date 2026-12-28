// editor/src/components/fields/BooleanField.jsx

/**
 * BooleanField - toggle switch for true/false values.
 */
export function BooleanField({ name, schema, value = false, onChange, error }) {
  const { label, description } = schema;
  const fieldId = `field-${name}`;

  return (
    <div className="flex w-full flex-col gap-1.25">
      <div className="flex items-center gap-2.5">
        <button
          id={fieldId}
          type="button"
          role="switch"
          aria-checked={!!value}
          onClick={() => onChange(!value)}
          className={`relative h-5 w-8.5 shrink-0 rounded-full transition-colors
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

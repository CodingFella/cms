// editor/src/components/fields/BooleanField.jsx

/**
 * BooleanField — toggle switch for true/false values.
 */
export function BooleanField({ name, schema, value = false, onChange, error }) {
  const { label, description } = schema;
  const fieldId = `field-${name}`;

  return (
    <div className="flex flex-col gap-1 w-full">
      <div className="flex items-center justify-between">
        <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
          {label || name}
        </label>

        {/* Toggle */}
        <button
          id={fieldId}
          type="button"
          role="switch"
          aria-checked={!!value}
          onClick={() => onChange(!value)}
          className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer
            ${value ? 'bg-palm' : 'bg-gray-300'}`}
        >
          <span
            className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform
              ${value ? 'translate-x-4' : 'translate-x-0'}`}
          />
        </button>
      </div>

      {description && <p className="text-xs text-gray-500">{description}</p>}
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}
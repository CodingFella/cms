// editor/src/components/fields/NumberField.jsx

/**
 * NumberField — numeric input with optional min/max from schema.
 */
export function NumberField({ name, schema, value = '', onChange, error }) {
  const { label, description, required, min, max } = schema;
  const fieldId = `field-${name}`;

  return (
    <div className="flex flex-col gap-1 w-full">
      <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </label>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      <input
        id={fieldId}
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const v = e.target.value;
          // Store as number, or empty string when cleared
          onChange(v === '' ? '' : Number(v));
        }}
        className={`w-full px-2 h-8 border rounded bg-white text-sm focus:outline-none focus:ring-1 focus:ring-gray-400
          ${error ? 'border-brand-red' : 'border-gray-500'}`}
      />

      {(min !== undefined || max !== undefined) && (
        <p className="text-xs text-gray-400">
          {min !== undefined && `Min: ${min}`}
          {min !== undefined && max !== undefined && ' · '}
          {max !== undefined && `Max: ${max}`}
        </p>
      )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}
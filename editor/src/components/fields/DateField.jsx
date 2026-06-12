// editor/src/components/fields/DateField.jsx

/**
 * DateField — native date input.
 */
export function DateField({ name, schema, value = '', onChange, error }) {
  const { label, description, required } = schema;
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
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-2 h-8 border rounded bg-white text-sm focus:outline-none focus:ring-1 focus:ring-gray-400
          ${error ? 'border-brand-red' : 'border-gray-500'}`}
      />

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}
// editor/src/components/fields/EnumField.jsx

/**
 * EnumField — dropdown for a fixed set of options.
 *
 * Schema shape: { options: ['a', 'b'], labels: { a: 'Label A', b: 'Label B' } }
 * `labels` is optional; falls back to the raw option value.
 */
export function EnumField({ name, schema, value = '', onChange, error }) {
  const { label, description, required, options = [], labels = {} } = schema;
  const fieldId = `field-${name}`;

  return (
    <div className="flex flex-col gap-1 w-full">
      <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </label>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      <select
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-2 h-8 border rounded bg-white text-sm focus:outline-none focus:ring-1 focus:ring-gray-400
          ${error ? 'border-brand-red' : 'border-gray-500'}`}
      >
        <option value="">Select...</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {labels[opt] || opt}
          </option>
        ))}
      </select>

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}
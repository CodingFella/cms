// editor/src/components/fields/TextArea.jsx

/**
 * TextArea — multi-line text input for longText and richText (V1 uses a
 * plain textarea for richText; a full editor comes in Phase 5).
 */
export function TextArea({ name, schema, value = '', onChange, error }) {
  const { label, description, required, maxLength } = schema;
  const fieldId = `field-${name}`;

  return (
    <div className="flex flex-col gap-1 w-full">
      <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </label>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      <textarea
        id={fieldId}
        value={value}
        maxLength={maxLength}
        rows={4}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-2 py-1 border rounded bg-white text-sm resize-y focus:outline-none focus:ring-1 focus:ring-gray-400
          ${error ? 'border-brand-red' : 'border-gray-500'}`}
      />

      {maxLength && (
        <p className="text-xs text-gray-400 text-right">
          {value.length} / {maxLength}
        </p>
      )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}
// editor/src/components/fields/TextField.jsx

/**
 * TextField — single-line text input.
 *
 * @param {string}   name      - Field key (for id/label association)
 * @param {Object}   schema    - Field schema: { label, description, required, maxLength }
 * @param {string}   value     - Current value
 * @param {Function} onChange  - (newValue) => void
 * @param {string}   error     - Validation error message (shown after save attempt)
 */
export default function TextField({ name, schema, value = '', onChange, error }) {
  const { label, description, required, maxLength } = schema;
  const fieldId = `field-${name}`;

  return (
    <div className="flex flex-col gap-1 w-full">
      {/* Label */}
      <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </label>

      {/* Help text */}
      {description && (
        <p className="text-xs text-gray-500">{description}</p>
      )}

      {/* Input */}
      <input
        id={fieldId}
        type="text"
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full px-2 h-8 border rounded bg-white text-sm focus:outline-none focus:ring-1 focus:ring-gray-400
          ${error ? 'border-brand-red' : 'border-gray-500'}`}
      />

      {/* maxLength counter */}
      {maxLength && (
        <p className="text-xs text-gray-400 text-right">
          {value.length} / {maxLength}
        </p>
      )}

      {/* Validation error */}
      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}
// editor/src/components/fields/HeadingField.jsx

/**
 * HeadingField — text input plus a heading-level dropdown.
 *
 * Value shape: { text, level }. A bare string is tolerated (legacy data) and
 * normalized to { text, level: levels[0] }.
 *
 * @param {string}   name      - Field key
 * @param {Object}   schema    - { label, description, required, maxLength, levels }
 * @param {Object}   value     - { text, level } (or a legacy string)
 * @param {Function} onChange  - (newValue) => void
 * @param {string}   error     - Validation error message
 */
export function HeadingField({ name, schema, value = '', onChange, error }) {
  const { label, description, required, maxLength, levels = ['h1'] } = schema;
  const fieldId = `field-${name}`;

  const v =
    typeof value === 'string'
      ? { text: value, level: levels[0] }
      : value || { text: '', level: levels[0] };

  const update = (patch) => onChange({ ...v, ...patch });

  return (
    <div className="flex flex-col gap-1 w-full">
      <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </label>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      <div className="flex gap-2">
        <select
          value={v.level}
          onChange={(e) => update({ level: e.target.value })}
          className={`px-2 h-8 border rounded bg-white text-sm focus:outline-none focus:ring-1 focus:ring-gray-400
            ${error ? 'border-brand-red' : 'border-gray-500'}`}
        >
          {levels.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl.toUpperCase()}
            </option>
          ))}
        </select>

        <input
          id={fieldId}
          type="text"
          value={v.text}
          maxLength={maxLength}
          onChange={(e) => update({ text: e.target.value })}
          className={`flex-1 px-2 h-8 border rounded bg-white text-sm focus:outline-none focus:ring-1 focus:ring-gray-400
            ${error ? 'border-brand-red' : 'border-gray-500'}`}
        />
      </div>

      {maxLength && (
        <p className="text-xs text-gray-400 text-right">
          {v.text.length} / {maxLength}
        </p>
      )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

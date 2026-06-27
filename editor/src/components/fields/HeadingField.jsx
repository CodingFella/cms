// editor/src/components/fields/HeadingField.jsx

// Heading text scales to match the selected level, Notion-style.
const LEVEL_STYLE = {
  h1: 'text-3xl font-bold',
  h2: 'text-2xl font-bold',
  h3: 'text-xl font-semibold',
  h4: 'text-lg font-semibold',
  h5: 'text-base font-semibold',
  h6: 'text-sm font-semibold',
};

/**
 * HeadingField — borderless heading input whose text + ghost placeholder scale
 * to the selected level, with a compact segmented level picker.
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
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={fieldId} className="text-sm font-medium leading-[1.4]">
        {label || name}
        {required && <span className="text-brand-red"> *</span>}
      </label>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      {/* Segmented level picker */}
      <div className="flex gap-0.5">
        {levels.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => update({ level: lvl })}
            className={`text-xs px-2 py-0.5 rounded cursor-pointer ${
              v.level === lvl
                ? 'bg-gray-200 text-gray-900'
                : 'text-gray-400 hover:bg-gray-100'
            }`}
          >
            {lvl.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Borderless heading input — font size follows the level */}
      <input
        id={fieldId}
        type="text"
        value={v.text}
        maxLength={maxLength}
        placeholder={label || 'Heading'}
        onChange={(e) => update({ text: e.target.value })}
        // ponytail: single-line input — heading text scrolls rather than wrapping;
        // swap to an auto-grow <textarea> only if multi-line headings are needed.
        className={`w-full bg-transparent border-0 p-0 focus:outline-none leading-tight placeholder:text-gray-300 ${
          LEVEL_STYLE[v.level] || LEVEL_STYLE.h2
        }`}
      />

      {maxLength && (
        <p className="text-xs text-gray-400 text-right">
          {v.text.length} / {maxLength}
        </p>
      )}

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}

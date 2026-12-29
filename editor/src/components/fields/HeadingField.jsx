// editor/src/components/fields/HeadingField.jsx

import { useId } from 'react';
import { Field } from './Field';
import { inputClass } from './styles';

/**
 * HeadingField - heading text with a compact segmented level picker.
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
  const { label, maxLength, levels = ['h1'] } = schema;
  const fieldId = useId();

  const v =
    typeof value === 'string'
      ? { text: value, level: levels[0] }
      : value || { text: '', level: levels[0] };

  const update = (patch) => onChange({ ...v, ...patch });

  return (
    <Field schema={schema} name={name} htmlFor={fieldId} length={v.text.length} error={error}>
      {/* Segmented level picker */}
      <div className="flex gap-0.5">
        {levels.map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={v.level === lvl}
            onClick={() => update({ level: lvl })}
            className={`rounded-control px-2 py-0.5 text-xs ${
              v.level === lvl ? 'bg-panel-active' : 'text-ink-muted hover:bg-panel'
            }`}
          >
            {lvl.toUpperCase()}
          </button>
        ))}
      </div>

      <input
        id={fieldId}
        type="text"
        value={v.text}
        maxLength={maxLength}
        placeholder={label || 'Heading'}
        onChange={(e) => update({ text: e.target.value })}
        className={`${inputClass(error)} font-semibold placeholder:font-normal`}
      />
    </Field>
  );
}

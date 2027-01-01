// editor/src/components/KindPicker.jsx

/**
 * KindPicker - what a new entry is going to be, as cards to choose from.
 *
 * @param {string}   legend
 * @param {{ kind: string, label: string, description?: string, icon: ReactNode }[]} kinds
 * @param {string}   value      - The chosen kind
 * @param {Function} onChange   - (kind) => void
 * @param {Function} [onPoint]  - (pointed) => void, whether it is chosen with the mouse
 *   and not by keyboard
 * @param {boolean}  [disabled]
 */
export function KindPicker({ legend, kinds, value, onChange, onPoint, disabled }) {
  return (
    <fieldset disabled={disabled} className="@container min-w-0">
      <legend className="mb-2.5">{legend}</legend>
      <div className={`grid gap-2.5 ${kinds.length === 3 ? '@xl:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {kinds.map(({ kind, label, description, icon }) => (
          <label
            key={kind}
            onPointerDown={() => onPoint?.(true)}
            onKeyDown={() => onPoint?.(false)}
            className="relative flex cursor-pointer gap-3 rounded-control border border-line-control px-3.5 py-3 hover:border-ink-faint has-checked:border-ink has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-sky"
          >
            <input
              type="radio"
              name="kind"
              checked={value === kind}
              onChange={() => onChange(kind)}
              aria-describedby={description && `new-${kind}-description`}
              aria-label={label}
              className="sr-only"
            />
            <span className="flex h-5 w-3.5 shrink-0 items-center justify-center text-ink-muted">{icon}</span>
            <span>
              <span className="block font-semibold">{label}</span>
              {description && (
                <span id={`new-${kind}-description`} className="block text-xs text-ink-muted">
                  {description}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

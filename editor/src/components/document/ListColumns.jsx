// editor/src/components/document/ListColumns.jsx

/**
 * ListColumns - the part of a list's menu that sets how many columns it has.
 *
 * @param {number}   current  - 1, 2 or 3
 * @param {Function} onSelect - (columns) => void
 */
export default function ListColumns({ current, onSelect }) {
  return (
    <div
      role="group"
      aria-label="Columns"
      className="flex items-center justify-between px-3 py-1.5"
    >
      <span aria-hidden="true">Columns</span>
      <div className="flex gap-0.5 rounded bg-panel p-0.5">
        {[1, 2, 3].map((columns) => (
          <button
            key={columns}
            type="button"
            aria-label={columns === 1 ? '1 column' : `${columns} columns`}
            aria-pressed={columns === current}
            // Don't take the focus, and thereby the selection, from the editor.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(columns)}
            className="size-6 rounded-sm text-ink-muted hover:bg-panel-active hover:text-ink aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:ring-1 aria-pressed:ring-ink-muted pointer-coarse:h-9"
          >
            {columns}
          </button>
        ))}
      </div>
    </div>
  );
}

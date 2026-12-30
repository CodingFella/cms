// editor/src/components/fields/ToolbarButton.jsx

/** ToolbarButton - a button of the rich text toolbar. */
export default function ToolbarButton({ active = false, disabled = false, title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      // Don't steal focus (and thereby the selection) from the editor.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-(--toolbar-button,1.5rem) min-w-(--toolbar-button,1.5rem) items-center justify-center rounded px-1 text-(length:--toolbar-text,0.75rem) font-medium
        disabled:cursor-default disabled:opacity-40
        ${active ? 'bg-panel-active' : 'text-ink-muted hover:bg-panel'}`}
    >
      {children}
    </button>
  );
}

// editor/src/components/preview/PreviewDivider.jsx

/**
 * PreviewDivider - the draggable edge between the editor and the preview.
 * Works with the arrow keys too.
 *
 * @param {Object}   panel            - From usePreviewPanel
 * @param {boolean}  dragging
 * @param {Function} onDraggingChange - (dragging) => void
 */
export default function PreviewDivider({ panel, dragging, onDraggingChange }) {
  function handleMove(event) {
    if (!dragging) return;
    const row = event.currentTarget.parentElement.parentElement.getBoundingClientRect();
    panel.setShare(((row.right - event.clientX) / row.width) * 100);
  }

  function handleKeyDown(event) {
    const step = { ArrowLeft: 2, ArrowRight: -2 }[event.key];
    if (!step) return;
    event.preventDefault();
    panel.setShare(panel.share + step);
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize preview"
      aria-valuenow={panel.share}
      aria-valuemin={panel.minShare}
      aria-valuemax={panel.maxShare}
      tabIndex={0}
      onPointerDown={(event) => {
        event.preventDefault(); // don't start selecting text
        event.currentTarget.setPointerCapture(event.pointerId);
        onDraggingChange(true);
      }}
      onPointerMove={handleMove}
      onLostPointerCapture={() => onDraggingChange(false)}
      onKeyDown={handleKeyDown}
      className={`absolute inset-y-0 -left-1.25 z-1 w-2.25 cursor-col-resize touch-none outline-none
        after:absolute after:inset-y-0 after:left-1 after:w-0.5 hover:after:bg-sky focus-visible:after:bg-sky
        ${dragging ? 'after:bg-sky' : ''}`}
    />
  );
}

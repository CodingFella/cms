// editor/src/components/DropLine.jsx

/**
 * DropLine - marks where a dragged row will land. Absolutely positioned in the
 * gap beside a row, so it never affects layout or collision detection.
 *
 * @param {'top'|'bottom'|null} edge
 */
export default function DropLine({ edge }) {
  if (!edge) return null;
  return (
    <div
      className={`pointer-events-none absolute left-0 right-0 flex items-center ${
        edge === 'bottom' ? '-bottom-2.5' : '-top-2.5'
      }`}
    >
      <div className="h-2 w-2 -ml-0.5 rounded-full bg-sky" />
      <div className="h-0.5 flex-1 rounded-full bg-sky" />
    </div>
  );
}

// editor/src/components/DragGhost.jsx

import { DragHandle } from '@/components/icons';

/** DragGhost - the small card under the pointer while a row is dragged. */
export default function DragGhost({ ref, label, className = '' }) {
  return (
    <div
      ref={ref}
      className={`flex h-10 w-max max-w-80 items-center gap-3 rounded-md border border-line-control bg-white px-4 text-ui font-semibold shadow-lg ${className}`}
    >
      <DragHandle className="h-3 w-2 shrink-0 text-ink-muted" />
      <span className="truncate">{label}</span>
    </div>
  );
}

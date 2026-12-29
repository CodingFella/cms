// editor/src/components/document/RemovedMessage.jsx

import { CloseIcon } from '@/components/icons';

/**
 * RemovedMessage - says which block was just removed and offers to undo it,
 * for screens without a keyboard. Stays at the bottom while scrolling.
 *
 * @param {string|null} name   - The removed block's type; null hides the message
 * @param {Function} onUndo
 * @param {Function} onDismiss
 */
export default function RemovedMessage({ name, onUndo, onDismiss }) {
  return (
    // Always there, so screen readers announce what appears in it. It has no
    // height, so the page doesn't jump.
    <div role="status" className="sticky bottom-16 z-8 flex h-0 justify-center">
      {name && (
        <div className="flex h-11 shrink-0 items-center rounded bg-ink pl-4 text-white shadow-lg">
          {name} removed
          <button
            type="button"
            onClick={onUndo}
            className="h-full px-3 font-semibold underline focus-visible:-outline-offset-4 focus-visible:outline-white"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss"
            className="flex h-full w-10 items-center justify-center focus-visible:-outline-offset-4 focus-visible:outline-white"
          >
            <CloseIcon className="size-2.5" />
          </button>
        </div>
      )}
    </div>
  );
}

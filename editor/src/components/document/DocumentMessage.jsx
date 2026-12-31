// editor/src/components/document/DocumentMessage.jsx

import { CloseIcon } from '@/components/icons';

/**
 * DocumentMessage - says what just happened in the page document and offers to change
 * it: to undo a removal, also for screens without a keyboard, or to keep a pasted
 * table. Stays at the bottom while scrolling.
 *
 * @param {{ text: string, action?: string }|null} message - `action`: the button's
 *   text; null hides the message
 * @param {Function} onAction
 * @param {Function} onDismiss
 */
export default function DocumentMessage({ message, onAction, onDismiss }) {
  return (
    // Always there, so screen readers announce what appears in it. It has no
    // height, so the page doesn't jump.
    <div role="status" className="sticky bottom-16 z-8 flex h-0 justify-center">
      {message && (
        <div className="flex h-11 shrink-0 items-center rounded bg-ink pl-4 text-white shadow-lg">
          {message.text}
          {message.action && (
            <button
              type="button"
              onClick={onAction}
              className="h-full px-3 font-semibold underline focus-visible:-outline-offset-4 focus-visible:outline-white"
            >
              {message.action}
            </button>
          )}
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

// editor/src/components/Popover.jsx

import { useState } from 'react';

/**
 * Popover - a text button that opens a panel below it. Closes on Escape (focus
 * returns to the button) and on a click outside.
 *
 * @param {ReactNode} trigger  - The button's content
 * @param {Function}  children - (close) => ReactNode; mounted only while open
 */
export default function Popover({ trigger, children }) {
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState(null);

  function close() {
    setOpen(false);
    button?.focus();
  }

  return (
    <div
      className="relative shrink-0"
      onKeyDown={(e) => e.key === 'Escape' && open && close()}
    >
      <button
        ref={setButton}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="-mx-2 -my-0.75 flex items-center gap-1.5 rounded-control px-2 py-0.75 hover:bg-panel"
      >
        {trigger}
      </button>
      {open && (
        <>
          {/* Click-outside backdrop; both sit above the sticky action bar */}
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <div className="absolute -left-2 top-7 z-20 flex w-85 flex-col gap-5 rounded border border-line-strong bg-white p-5 shadow-lg">
            {children(close)}
          </div>
        </>
      )}
    </div>
  );
}

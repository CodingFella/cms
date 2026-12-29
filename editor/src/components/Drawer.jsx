// editor/src/components/Drawer.jsx

import { useId } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from '@/components/icons';
import { useModalFocus } from '@/hooks/useModalFocus';

/**
 * Drawer - a large panel from the right, for picking one of many things.
 *
 * @param {string}    title
 * @param {Function}  onClose
 * @param {ReactNode} children
 */
export default function Drawer({ title, onClose, children }) {
  const modal = useModalFocus(onClose);
  const titleId = useId();

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex bg-white/75 pl-6 text-ui backdrop-blur-sm md:pl-30"
      onClick={onClose}
    >
      <div
        {...modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="flex-1 animate-drawer-in overflow-y-auto border-l border-line bg-white px-6 pb-15 pt-12.5 shadow-2xl outline-none md:px-15"
      >
        <div className="mb-7.5 flex items-center justify-between">
          <h2 id={titleId} className="text-[26px] font-medium leading-8">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center text-ink-muted hover:text-ink"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

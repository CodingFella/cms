// editor/src/components/ConfirmDialog.jsx

import { useId } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '@/hooks/useModalFocus';
import Button from './Button';

/**
 * ConfirmDialog - asks before doing something. Escape and a click outside cancel.
 *
 * @param {string}    title
 * @param {string}    confirmLabel - What the main button does, e.g. "Save anyway"
 * @param {ReactNode} children     - What will happen
 */
export default function ConfirmDialog({ title, confirmLabel, onConfirm, onCancel, children }) {
  const modal = useModalFocus(onCancel);
  const titleId = useId();

  return createPortal(
    <div className="fixed inset-0 z-50 flex overflow-y-auto bg-white/75 p-6 backdrop-blur-sm" onClick={onCancel}>
      <div
        {...modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="m-auto w-full max-w-130 rounded border border-line bg-white p-7.5 shadow-2xl outline-none"
      >
        <h2 id={titleId} className="mb-3 text-xl font-medium">
          {title}
        </h2>
        {children}
        <div className="mt-6 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

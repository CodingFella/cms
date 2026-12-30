// editor/src/components/fields/LinkPopup.jsx

import { createPortal } from 'react-dom';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { useLinkPopup } from '@/hooks/useLinkPopup';
import LinkCard from './LinkCard';
import LinkForm from './LinkForm';
import { applyLink, editLink, leaveLinkPopup, removeLink } from './richTextLinks';

/**
 * LinkPopup - at a link in a rich text editor: where it leads, after a click on
 * it, or the form to set that. Portaled to <body> so no card can clip it.
 */
export default function LinkPopup({ editor }) {
  const { popup, position, popupRef } = useLinkPopup(editor);
  const pageId = usePageDocumentContext()?.pageId;
  if (!popup) return null;

  return createPortal(
    <div
      ref={popupRef}
      role="dialog"
      aria-label="Link"
      className="fixed z-50 max-w-[calc(100vw-1rem)] overflow-hidden rounded-md border border-line-strong bg-white shadow-lg"
      // Not `visibility: hidden` until it is placed: a hidden text box can't take the focus.
      style={position || { left: 0, top: 0, opacity: 0 }}
    >
      {popup.mode === 'card' ? (
        <LinkCard
          url={popup.href}
          onEdit={editor.isEditable ? () => editLink(editor) : undefined}
          onRemove={editor.isEditable ? () => removeLink(editor) : undefined}
        />
      ) : (
        <LinkForm
          url={popup.href}
          pageId={pageId}
          onApply={(href) => applyLink(editor, href)}
          onRemove={() => removeLink(editor)}
          onCancel={() => leaveLinkPopup(editor)}
        />
      )}
    </div>,
    document.body,
  );
}

// editor/src/components/CompositionCanvas.jsx

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useContentTypes } from '@/hooks/useContentTypes';
import PageDocument from '@/components/document/PageDocument';

/**
 * CompositionCanvas - a page's body, once its blocks have loaded. The blocks
 * its layout adds are listed under the title instead (see PageDetails).
 *
 * Blocks are owned by the parent (CompositionEditor) so the action bar can read
 * their status; this component receives them as props.
 *
 * @param {Object}   page          - The page entry
 * @param {Array}    blocks        - Resolved body blocks [{ id, span, entry }]
 * @param {boolean}  blocksLoading
 * @param {Object}   documentRef   - Receives the document's { save, readDraft }
 * @param {Function} onDirtyChange - (dirty) => void
 * @param {Function} onEdit        - Called on every edit, saved or not
 * @param {Function} onPageSaved   - (updatedPage) => void
 * @param {Function} onBlockSaved  - (blockId, updatedEntry) => void
 */
export default function CompositionCanvas({
  page,
  blocks,
  blocksLoading,
  documentRef,
  onDirtyChange,
  onEdit,
  onPageSaved,
  onBlockSaved,
}) {
  const { user } = useAuth();
  const { byId, byName, loading: typesLoading } = useContentTypes();

  // Once the document is open it holds unsaved work, so a later load must not
  // unmount it.
  const ready = !(blocksLoading || typesLoading);
  const [openedId, setOpenedId] = useState(null);
  if (ready && openedId !== page.id) setOpenedId(page.id);
  if (openedId !== page.id) {
    return <p className="px-(--gutter) py-7.5 text-ink-muted">Loading blocks...</p>;
  }

  return (
    <PageDocument
      key={page.id}
      ref={documentRef}
      page={page}
      blocks={blocks}
      byId={byId}
      byName={byName}
      // Mirrors the server's canEdit gate: every role but viewer can edit.
      editable={user?.role !== 'viewer'}
      onDirtyChange={onDirtyChange}
      onEdit={onEdit}
      onPageSaved={onPageSaved}
      onBlockSaved={onBlockSaved}
    />
  );
}

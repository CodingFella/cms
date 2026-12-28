// editor/src/components/CompositionCanvas.jsx

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLayout } from '@/hooks/useLayout';
import { useContentTypes } from '@/hooks/useContentTypes';
import EntryCard from '@/components/blocks/EntryCard';
import PageDocument from '@/components/document/PageDocument';

/**
 * CompositionCanvas - a page's body, between the read-only blocks its layout
 * puts around it.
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
  const { beforeSlot, afterSlot, loading: layoutLoading } = useLayout(page, byId);

  // Once the document is open it holds unsaved work, so a later load (another
  // layout, say) must not unmount it.
  const ready = !(blocksLoading || typesLoading || layoutLoading);
  const [openedId, setOpenedId] = useState(null);
  if (ready && openedId !== page.id) setOpenedId(page.id);
  if (openedId !== page.id) {
    return <p className="text-ink-muted">Loading blocks...</p>;
  }

  // Layout block card (marked as coming from the layout; not draggable)
  function renderLayoutBlock(block) {
    if (!block.entry) return null;
    const schema = byId[block.entry.content_type_id]?.schema;
    return (
      <EntryCard
        key={block.id}
        entry={block.entry}
        schema={schema}
        name={schema?.label || 'Block'}
        saveType="block"
        isPartOfLayout
      />
    );
  }

  return (
    <div className="flex w-full flex-col gap-5">
      {beforeSlot.map(renderLayoutBlock)}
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
      {afterSlot.map(renderLayoutBlock)}
    </div>
  );
}

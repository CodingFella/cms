// editor/src/components/CompositionCanvas.jsx

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useContentTypes } from '@/hooks/useContentTypes';
import PageDocument from '@/components/document/PageDocument';

/**
 * CompositionCanvas - a page's body or sidebar, once its blocks have loaded. The blocks
 * its layout adds are listed under the title instead (see PageDetails).
 *
 * Blocks are owned by the parent (CompositionEditor) so the action bar can read
 * their status; this component receives them as props.
 *
 * @param {Object}   page          - The page entry
 * @param {string}   field         - The page's field to edit: 'body' or 'sidebar'
 * @param {Array}    blocks        - Its resolved blocks [{ id, span, background, fullWidth, entry }]
 * @param {boolean}  blocksLoading
 * @param {boolean}  [hasSidebar]  - Whether the page has a column beside these blocks
 * @param {Object}   documentRef   - Receives the document's { save, readDraft, showAllErrors }
 * @param {boolean}  [hidden]      - Show only `children`; the document keeps its edits
 * @param {boolean}  [autoFocus]   - Put the cursor in the document when it opens
 * @param {Function} onDirtyChange - (dirty) => void
 * @param {Function} onErrorCountChange - See PageDocument
 * @param {Function} onEdit        - Called on every edit, saved or not
 * @param {Function} onPageSaved   - (updatedPage) => void
 * @param {Function} onBlockSaved  - (blockId, updatedEntry) => void
 * @param {ReactNode} [children]    - Shown above the document, in its column
 */
export default function CompositionCanvas({
  page,
  field,
  blocks,
  blocksLoading,
  hasSidebar,
  documentRef,
  hidden,
  autoFocus,
  onDirtyChange,
  onErrorCountChange,
  onEdit,
  onPageSaved,
  onBlockSaved,
  children,
}) {
  const { user } = useAuth();
  const { byId, byName, backgrounds, loading: typesLoading } = useContentTypes();

  // Once the document is open it holds unsaved work, so a later load must not
  // unmount it.
  const ready = !(blocksLoading || typesLoading);
  const target = `${page.id}:${field}`;
  const [opened, setOpened] = useState(null);
  if (ready && opened !== target) setOpened(target);
  if (opened !== target) {
    return <p className="px-(--gutter) py-7.5 text-ink-muted">Loading blocks...</p>;
  }

  return (
    <PageDocument
      key={target}
      ref={documentRef}
      page={page}
      field={field}
      hidden={hidden}
      blocks={blocks}
      byId={byId}
      byName={byName}
      backgrounds={backgrounds}
      hasSidebar={hasSidebar}
      // Mirrors the server's canEdit gate: every role but viewer can edit.
      editable={user?.role !== 'viewer'}
      autoFocus={autoFocus}
      onDirtyChange={onDirtyChange}
      onErrorCountChange={onErrorCountChange}
      onEdit={onEdit}
      onPageSaved={onPageSaved}
      onBlockSaved={onBlockSaved}
    >
      {children}
    </PageDocument>
  );
}

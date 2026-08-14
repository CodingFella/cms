// editor/src/components/CompositionCanvas.jsx

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLayout } from '@/hooks/useLayout';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useAddBlock } from '@/hooks/useAddBlock';
import { useRemoveBlock } from '@/hooks/useRemoveBlock';
import EntryCard from '@/components/blocks/EntryCard';
import SortableComposition from '@/components/SortableComposition';
import BlockPicker from '@/components/blocks/BlockPicker';

/**
 * CompositionCanvas — renders a page's full composition.
 *
 * Blocks are owned by the parent (CompositionEditor) so the approval bar can read
 * their status; this component receives them as props.
 *
 * @param {Object}   page         - The page entry
 * @param {Array}    blocks       - Resolved body blocks [{ id, span, entry }]
 * @param {boolean}  blocksLoading
 * @param {Function} onPageSaved  - (updatedPage) => void
 * @param {Function} onBlockSaved - (blockId, updatedEntry) => void
 * @param {Function} onReorder    - ({ body }) => void; saves the page body order
 */
export default function CompositionCanvas({
  page,
  blocks,
  blocksLoading,
  onPageSaved,
  onBlockSaved,
  onReorder,
}) {
  const { user } = useAuth();
  const { byId, byName, loading: typesLoading } = useContentTypes();
  const { beforeSlot, afterSlot, loading: layoutLoading } = useLayout(page, byId);
  const { addBlock, adding } = useAddBlock(page, {
    type: 'page',
    field: 'body',
    onSaved: onPageSaved,
  });
  const { removeBlock } = useRemoveBlock(page, {
    type: 'page',
    field: 'body',
    onSaved: onPageSaved,
  });
  // Mirrors the server's canEdit gate: every role but viewer can remove blocks
  const canRemove = user?.role !== 'viewer';

  const [pickerOpen, setPickerOpen] = useState(false);

  const pageSchema = byId[page.content_type_id]?.schema;
  const allowedTypes = pageSchema?.fields?.body?.allowedTypes || [];

  async function handleSelectType(typeName) {
    setPickerOpen(false);
    await addBlock(typeName);
  }

  // Sortable items are the page's own body blocks only — dragging is confined to
  // the page-content area; the layout's before/after blocks aren't draggable.
  // Each block carries its body row so a reorder rebuilds fields.body.
  // ponytail: one block per row (current model), mirroring LayoutCanvas.
  const body = page.fields?.body || [];
  const items = blocks.map((block, i) => ({
    kind: 'block',
    id: block.id,
    block,
    row: body[i],
  }));

  function handleReorder(moved) {
    onReorder?.({ body: moved.map((it) => it.row) });
  }

  if (blocksLoading || typesLoading || layoutLoading) {
    return <p className="text-gray-400">Loading blocks...</p>;
  }

  // Layout block card (read-marked with the layout icon; not draggable)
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
    <div className="flex flex-col gap-4 w-full">
      {/* Layout blocks before the slot (e.g. Header) */}
      {beforeSlot.map(renderLayoutBlock)}

      {/* Page's own body blocks — the draggable page-content area. Skipped when
          empty so the empty sortable container doesn't add a stray flex gap. */}
      {items.length > 0 && (
        <SortableComposition
          items={items}
          byId={byId}
          orderSignal={page.fields?.body}
          onReorder={handleReorder}
          onBlockSaved={onBlockSaved}
          onRemoveBlock={canRemove ? removeBlock : undefined}
        />
      )}

      {/* Add block (page body only) */}
      <button
        onClick={() => setPickerOpen(true)}
        disabled={adding}
        className="w-full py-3 rounded border border-gray-400 text-xl font-medium text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
      >
        {adding ? 'Adding...' : '+ Add Block'}
      </button>

      {/* Layout blocks after the slot (e.g. Footer) */}
      {afterSlot.map(renderLayoutBlock)}

      {/* Block picker modal */}
      {pickerOpen && (
        <BlockPicker
          allowedTypes={allowedTypes}
          byName={byName}
          onSelect={handleSelectType}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
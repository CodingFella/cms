// editor/src/pages/LayoutEditor.jsx

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { useEntry } from '@/hooks/useEntry';
import { useCompositionBlocks } from '@/hooks/useCompositionBlocks';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useApprove } from '@/hooks/useApprove';
import { needsApproval } from '@/utils/status';
import StatusBadge from '@/components/StatusBadge';
import EntryCard from '@/components/blocks/EntryCard';
import BlockPicker from '@/components/blocks/BlockPicker';
import ApprovalBar from '@/components/ApprovalBar';
import { TrashIcon, MoreIcon } from '@/components/icons';
import { BooleanField } from '@/components/fields/BooleanField';

/**
 * LayoutEditor — edits a single layout: name, isDefault, and its composition
 * blocks with a marker showing where page content inserts (the slot).
 *
 * @param {Function} onChanged - Called after a save so the list can refresh.
 */
export default function LayoutEditor({ onChanged }) {
  const { id } = useParams();
  const api = useApi();
  const { entry: layout, setEntry: setLayout, loading, error } = useEntry('layout', id);
  const { byId, byName, loading: typesLoading } = useContentTypes();

  const composition = layout?.fields?.composition;
  const { blocks, updateBlock, loading: blocksLoading } = useCompositionBlocks(composition);
  const { approve, approving } = useApprove(layout, (updated) => {
    setLayout(updated);
    onChanged?.();
  });

  const [name, setName] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    setName(layout?.fields?.name || '');
  }, [layout?.id, layout?.fields?.name]);

  async function handleSaveFields(partial) {
    try {
      const data = await api(`/editor/entries/layout/${id}`, {
        method: 'PUT',
        body: { fields: { ...layout.fields, ...partial } },
      });
      setLayout(data.data);
      onChanged?.();
    } catch (err) {
      console.error('Save layout failed:', err);
    }
  }

  function commitName() {
    const trimmed = name.trim();
    if (trimmed && trimmed !== layout.fields?.name) {
      handleSaveFields({ name: trimmed });
    } else if (!trimmed) {
      setName(layout.fields?.name || '');
    }
  }

  async function handleAddBlock(typeName) {
    setPickerOpen(false);
    setAdding(true);
    try {
      const created = await api(`/editor/entries/${typeName}`, {
        method: 'POST',
        body: { fields: {}, parentId: layout.id },
      });
      const newComposition = [
        ...(layout.fields?.composition || []),
        { row: [{ blockId: created.data.id, span: 12 }] },
      ];
      await handleSaveFields({ composition: newComposition });
    } catch (err) {
      console.error('Add block failed:', err);
    } finally {
      setAdding(false);
    }
  }

  if (loading || typesLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-red-600">{error}</div>
    );
  }
  if (!layout) return null;

  const schema = byId[layout.content_type_id]?.schema;
  const slotPosition = schema?.fields?.composition?.slotPosition ?? blocks.length;
  const allowedTypes = schema?.fields?.composition?.allowedTypes || [];

  // Split blocks around the slot for the "page content" marker
  const beforeSlot = blocks.slice(0, slotPosition);
  const afterSlot = blocks.slice(slotPosition);

  const canApprove =
    needsApproval(layout) || blocks.some((b) => needsApproval(b.entry));

  function renderBlock(block) {
    const blockSchema = byId[block.entry.content_type_id]?.schema;
    return (
      <EntryCard
        key={block.id}
        entry={block.entry}
        schema={blockSchema}
        name={blockSchema?.label || 'Block'}
        saveType="block"
        defaultExpanded
        onSaved={(blockId, updated) => updateBlock(blockId, updated)}
      />
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        {/* Header */}
        <div className="px-8 py-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center flex-1 min-w-0 gap-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
                placeholder="Untitled layout"
                aria-label="Layout name"
                className="font-medium leading-[1.1] bg-transparent outline-none border-b border-transparent focus:border-gray-300 flex-1 min-w-0 placeholder:text-gray-300"
                style={{ fontSize: 36 }}
              />
              <StatusBadge entry={layout} size="lg" />
              {layout.fields?.isDefault && (
                <span className="shrink-0 text-xs px-1.5 py-0.5 rounded bg-palm/10 text-palm font-medium">
                  default
                </span>
              )}
            </div>

            {/* Actions */}
            <div className="relative flex items-center gap-2 shrink-0 text-gray-600">
              <button
                className="group w-8 h-8 rounded-full cursor-pointer hover:bg-brand-red/10"
                aria-label="Delete layout"
                onClick={() => console.log('delete layout')}
              >
                <TrashIcon className="w-5 h-5 mx-auto my-auto group-hover:text-brand-red" />
              </button>

              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="group w-8 h-8 rounded-full cursor-pointer hover:bg-gray-200"
                aria-label="More options"
                aria-expanded={menuOpen}
              >
                <MoreIcon className="w-5 h-1.5 mx-auto my-auto group-hover:text-gray-900" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-10 z-20 w-64 bg-white border border-gray-200 rounded-lg shadow-lg p-4">
                    <BooleanField
                      name="isDefault"
                      schema={{ label: 'Default layout', description: 'Used by pages with no layout set.' }}
                      value={!!layout.fields?.isDefault}
                      onChange={(val) => handleSaveFields({ isDefault: val })}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Composition with slot marker */}
        <div className="px-8 pb-8 flex flex-col gap-4">
          {blocksLoading ? (
            <p className="text-gray-400">Loading blocks...</p>
          ) : (
            <>
              {beforeSlot.map(renderBlock)}

              {/* Slot marker — where page content inserts */}
              <div className="rounded border-2 border-dashed border-palm/40 bg-palm/5 py-6 text-center text-sm font-medium text-palm">
                Page content appears here
              </div>

              {afterSlot.map(renderBlock)}

              <button
                onClick={() => setPickerOpen(true)}
                disabled={adding}
                className="w-full py-3 rounded border border-gray-400 text-xl font-medium text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
              >
                {adding ? 'Adding...' : '+ Add Block'}
              </button>
            </>
          )}
        </div>
      </div>

      <ApprovalBar canApprove={canApprove} onApprove={approve} approving={approving} />

      {pickerOpen && (
        <BlockPicker
          allowedTypes={allowedTypes}
          byName={byName}
          onSelect={handleAddBlock}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
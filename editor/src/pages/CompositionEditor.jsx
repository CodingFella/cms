// editor/src/pages/CompositionEditor.jsx

import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { useEntry } from '@/hooks/useEntry';
import { useCompositionBlocks } from '@/hooks/useCompositionBlocks';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useApprove } from '@/hooks/useApprove';
import { needsApproval, getDisplayStatus } from '@/utils/status';
import EntryHeader from '@/components/EntryHeader';
import CompositionCanvas from '@/components/CompositionCanvas';
import LayoutCanvas from '@/components/LayoutCanvas';
import ApprovalBar from '@/components/ApprovalBar';
import Breadcrumb from '@/components/page-tree/Breadcrumb';
import { ReferenceField } from '@/components/fields/ReferenceField';
import { BooleanField } from '@/components/fields/BooleanField';

// Public site origin. Empty in production (same origin); set via VITE_PUBLIC_URL in dev.
const PUBLIC_BASE = import.meta.env.VITE_PUBLIC_URL || '';

// Mirrors the server-side requireRole gate on the approve and delete routes.
const APPROVER_ROLES = ['admin', 'developer', 'editor'];

// Everything that differs between editing a page and editing a layout.
const EDITOR_CONFIG = {
  page: {
    type: 'page',
    titleField: 'title',
    placeholder: 'Untitled',
    compositionField: 'body',
    emptyMessage: 'Select a page from the tree',
  },
  layout: {
    type: 'layout',
    titleField: 'name',
    placeholder: 'Untitled layout',
    compositionField: 'composition',
    emptyMessage: 'Select a layout, or create one',
  },
};

/**
 * CompositionEditor — the shared editor shell for pages and layouts. Owns entry
 * fetch, block resolution, approval, header, and the approval bar; delegates the
 * domain-specific middle to CompositionCanvas (page) or LayoutCanvas (layout).
 *
 * Props: kind ('page' | 'layout'), onChanged (refresh the owning list).
 * Page-only: selectedPage, pageMap, onNavigate, onRootClick (for the breadcrumb).
 */
export default function CompositionEditor({
  kind,
  onChanged,
  selectedPage,
  pageMap,
  onNavigate,
  onRootClick,
}) {
  const cfg = EDITOR_CONFIG[kind];
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const api = useApi();
  const { entry, setEntry, loading, error } = useEntry(cfg.type, id);
  const { byId, byName, loading: typesLoading } = useContentTypes();
  const {
    blocks,
    updateBlock,
    refreshBlocks,
    loading: blocksLoading,
  } = useCompositionBlocks(entry?.fields?.[cfg.compositionField]);
  const { approve, approving } = useApprove(entry, (updated) => {
    setEntry(updated);
    refreshBlocks(); // approve cascades to child blocks server-side; sync their badges
    onChanged?.();
  });

  const isApprover = APPROVER_ROLES.includes(user?.role);

  const { deleteEntry } = useDeleteEntry(cfg.type, id, () => {
    onChanged?.();
    navigate(`/${kind}s`); // back to the pages tree / layouts list
  });
  // EntryHeader hides the trash button when onDelete is undefined
  const onDelete = isApprover
    ? () => deleteEntry(entry?.fields?.[cfg.titleField] || cfg.placeholder)
    : undefined;

  // Save a partial set of fields merged onto the rest.
  async function handleSaveFields(partial) {
    try {
      const data = await api(`/editor/entries/${cfg.type}/${id}`, {
        method: 'PUT',
        body: { fields: { ...entry.fields, ...partial } },
      });
      setEntry(data.data);
      onChanged?.();
    } catch (err) {
      console.error('Save fields failed:', err);
    }
  }

  if (!id) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        {cfg.emptyMessage}
      </div>
    );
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
      <div className="flex-1 flex items-center justify-center text-red-600">
        {error}
      </div>
    );
  }

  if (!entry) return null;

  const canApprove =
    needsApproval(entry) || blocks.some((b) => needsApproval(b.entry));

  // Most recent save across the entry and its blocks. ISO strings sort
  // chronologically, so the max string is the latest timestamp.
  const lastSavedAt = [
    entry.updated_at,
    ...blocks.map((b) => b.entry?.updated_at),
  ]
    .filter(Boolean)
    .sort()
    .at(-1);

  const schema = byId[entry.content_type_id]?.schema;

  // Per-kind header slots
  let menu;
  let badge;
  let subline;
  if (kind === 'page') {
    menu = (
      <ReferenceField
        name="layout"
        schema={{
          type: 'reference',
          to: 'layout',
          label: 'Layout',
          placeholder: 'Default layout',
        }}
        value={entry.fields?.layout || ''}
        onChange={(layoutId) => handleSaveFields({ layout: layoutId })}
      />
    );
    const letter = getDisplayStatus(entry).letter;
    const hasLive = letter === 'P' || letter === 'M';
    subline = hasLive ? (
      <a
        href={`${PUBLIC_BASE}${entry.path}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-bronco-red hover:underline"
      >
        {entry.path}
      </a>
    ) : (
      <p className="text-sm text-gray-400" title="Not published yet">
        {entry.path}
      </p>
    );
  } else {
    menu = (
      <BooleanField
        name="isDefault"
        schema={{
          label: 'Default layout',
          description: 'Used by pages with no layout set.',
        }}
        value={!!entry.fields?.isDefault}
        onChange={(val) => handleSaveFields({ isDefault: val })}
      />
    );
    badge = entry.fields?.isDefault ? (
      <span className="shrink-0 text-xs px-1.5 py-0.5 rounded bg-palm/10 text-palm font-medium">
        default
      </span>
    ) : null;
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {kind === 'page' && (
        <Breadcrumb
          selectedPage={selectedPage}
          pageMap={pageMap}
          onNavigate={onNavigate}
          onRootClick={onRootClick}
        />
      )}
      <div className="flex-1 overflow-y-auto">
        <EntryHeader
          entry={entry}
          titleField={cfg.titleField}
          placeholder={cfg.placeholder}
          onSaveFields={handleSaveFields}
          onDelete={onDelete}
          badge={badge}
          menu={menu}
          subline={subline}
        />
        <div className="px-8 pb-8">
          {kind === 'page' ? (
            <CompositionCanvas
              page={entry}
              blocks={blocks}
              blocksLoading={blocksLoading}
              onPageSaved={setEntry}
              onBlockSaved={updateBlock}
              onReorder={({ body }) => handleSaveFields({ body })}
            />
          ) : (
            <LayoutCanvas
              layout={entry}
              blocks={blocks}
              blocksLoading={blocksLoading}
              schema={schema}
              byId={byId}
              byName={byName}
              onBlockSaved={updateBlock}
              onLayoutSaved={(updated) => {
                setEntry(updated);
                onChanged?.();
              }}
              onReorder={({ composition, slotPosition }) =>
                handleSaveFields({ composition, slotPosition })
              }
            />
          )}
        </div>
      </div>

      <ApprovalBar
        canApprove={canApprove}
        onApprove={approve}
        approving={approving}
        lastSavedAt={lastSavedAt}
        showApprove={isApprover}
      />
    </div>
  );
}

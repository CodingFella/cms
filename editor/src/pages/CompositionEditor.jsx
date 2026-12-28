// editor/src/pages/CompositionEditor.jsx

import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { useEntry } from '@/hooks/useEntry';
import { useCompositionBlocks } from '@/hooks/useCompositionBlocks';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useApprove } from '@/hooks/useApprove';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { needsApproval, getDisplayStatus, getCompositionStatus } from '@/utils/status';
import EntryHeader from '@/components/EntryHeader';
import CompositionCanvas from '@/components/CompositionCanvas';
import LayoutCanvas from '@/components/LayoutCanvas';
import EntryActions from '@/components/EntryActions';
import PreviewPanel from '@/components/preview/PreviewPanel';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { getPagePath } from '@/hooks/usePageTree';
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
    rootCrumb: { label: 'Pages', to: '/pages' },
    emptyMessage: 'Select a page from the sidebar',
  },
  layout: {
    type: 'layout',
    titleField: 'name',
    placeholder: 'Untitled layout',
    compositionField: 'composition',
    rootCrumb: { label: 'Layouts', to: '/layouts' },
    emptyMessage: 'Select a layout, or create one',
  },
};

/**
 * CompositionEditor — the shared editor shell for pages and layouts. Owns entry
 * fetch, block resolution, approval, header, and actions; delegates the
 * domain-specific middle to CompositionCanvas (page) or LayoutCanvas (layout).
 *
 * Props: kind ('page' | 'layout'), onChanged (refresh the owning list).
 * Page-only: pageMap (for the breadcrumb), preview (from usePreviewPanel; omit
 * for no side-by-side preview).
 */
export default function CompositionEditor({
  kind,
  onChanged,
  pageMap = {},
  preview,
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
  const { approve, approving, error: approveError } = useApprove(entry, (updated) => {
    setEntry(updated);
    refreshBlocks(updated.fields?.[cfg.compositionField]); // approve cascades to child blocks server-side; sync their badges
    onChanged?.();
  });

  const isApprover = APPROVER_ROLES.includes(user?.role);

  // The page document holds unsaved work and saves it on request. Layouts save
  // block by block, so they never set `dirty`.
  const documentRef = useRef(null);
  const previewRef = useRef(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const allowLeave = useUnsavedGuard(dirty);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      await documentRef.current.save();
      return true;
    } catch (err) {
      setSaveError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Approving publishes what is on screen, so save that first.
  async function handleApprove() {
    if (dirty && !(await handleSave())) return;
    await approve();
  }

  // A failed save's message is about the entry it was on.
  const [errorId, setErrorId] = useState(id);
  if (errorId !== id) {
    setErrorId(id);
    setSaveError(null);
  }

  useEffect(() => {
    if (kind !== 'page') return;
    function saveOnShortcut(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 's') return;
      event.preventDefault();
      if (dirty) handleSave();
    }
    window.addEventListener('keydown', saveOnShortcut);
    return () => window.removeEventListener('keydown', saveOnShortcut);
  }, [kind, dirty]);

  const { deleteEntry } = useDeleteEntry(cfg.type, id, () => {
    allowLeave();
    onChanged?.();
    navigate(`/${kind}s`); // back to the pages tree / layouts list
  });
  // EntryActions hides the menu when onDelete is undefined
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
      <div className="flex-1 flex items-center justify-center text-ink-muted">
        {cfg.emptyMessage}
      </div>
    );
  }

  if (loading || typesLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-ink-muted">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-danger-ink">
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

  const title = entry.fields?.[cfg.titleField] || cfg.placeholder;
  // Ancestors come from the tree; the open entry's own title from the entry,
  // which is fresher right after a rename.
  const crumbs = [
    cfg.rootCrumb,
    ...getPagePath(entry.parent_id, pageMap).map((page) => ({
      label: page.fields?.title || 'Untitled',
      to: `/pages/${page.id}`,
    })),
    { label: title },
  ];
  const previewOpen = !!preview?.open;
  const hasLive = ['P', 'M'].includes(getDisplayStatus(entry).letter);

  return (
    // --gutter is the side padding shared by everything in the editor column
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
        previewOpen ? '[--gutter:3.75rem] lg:[--gutter:2.75rem]' : '[--gutter:3.75rem]'
      }`}
    >
      <Breadcrumb items={crumbs} />
      <EntryHeader
        entry={entry}
        titleField={cfg.titleField}
        placeholder={cfg.placeholder}
        onSaveFields={handleSaveFields}
      />
      <EntryActions
        status={getCompositionStatus(entry, blocks.map((b) => b.entry))}
        lastSavedAt={lastSavedAt}
        previewUrl={kind === 'page' ? `/preview/page/${id}` : undefined}
        previewOpen={previewOpen}
        onTogglePreview={preview?.toggle}
        dirty={dirty}
        saving={saving}
        onSave={kind === 'page' && user?.role !== 'viewer' ? handleSave : undefined}
        saveError={saveError}
        canApprove={canApprove || dirty}
        onApprove={isApprover ? handleApprove : undefined}
        approving={approving}
        approveError={approveError}
        onDelete={onDelete}
      />

      {/* Must not shrink, or the sticky preview runs out of room to stick in. */}
      <div className="flex flex-[1_0_auto] items-start">
        <div
          className={`flex min-w-0 flex-1 flex-col self-stretch ${previewOpen ? '' : 'xl:flex-row'}`}
        >
          <div
            className={`min-w-0 px-(--gutter) py-7.5 ${previewOpen ? '' : 'flex-1 xl:pr-7.5'}`}
          >
            {kind === 'page' ? (
              <CompositionCanvas
                page={entry}
                blocks={blocks}
                blocksLoading={blocksLoading}
                documentRef={documentRef}
                onDirtyChange={setDirty}
                onEdit={() => previewRef.current?.refresh()}
                onPageSaved={setEntry}
                onBlockSaved={updateBlock}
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

          <aside
            aria-label={kind === 'page' ? 'Page settings' : 'Layout settings'}
            className={`flex shrink-0 flex-col gap-5 px-(--gutter) ${
              previewOpen
                ? 'pb-15'
                : 'order-first border-b border-line py-7.5 xl:order-none xl:w-85 xl:border-b-0 xl:border-l xl:pl-7.5'
            }`}
          >
            {kind === 'page' ? (
              <>
                <div className="flex flex-col gap-1.25">
                  <span>Path</span>
                  {hasLive ? (
                    <a
                      href={`${PUBLIC_BASE}${entry.path}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all underline underline-offset-2 hover:text-ink-muted"
                    >
                      {entry.path}
                    </a>
                  ) : (
                    <p className="break-all text-ink-muted" title="Not published yet">
                      {entry.path}
                    </p>
                  )}
                </div>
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
              </>
            ) : (
              <BooleanField
                name="isDefault"
                schema={{
                  label: 'Default layout',
                  description: 'Used by pages with no layout set.',
                }}
                value={!!entry.fields?.isDefault}
                onChange={(val) => handleSaveFields({ isDefault: val })}
              />
            )}
          </aside>
        </div>
        {previewOpen && (
          <PreviewPanel
            ref={previewRef}
            page={entry}
            documentRef={documentRef}
            panel={preview}
          />
        )}
      </div>
    </div>
  );
}

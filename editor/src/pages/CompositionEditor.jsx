// editor/src/pages/CompositionEditor.jsx

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { useEntry } from '@/hooks/useEntry';
import { useCompositionBlocks } from '@/hooks/useCompositionBlocks';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useApprove } from '@/hooks/useApprove';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { useCreateLink } from '@/hooks/useCreateLink';
import { getDisplayStatus } from '@/utils/status';
import { APPROVER_ROLES } from '@/utils/roles';
import EntryHeader from '@/components/EntryHeader';
import PageDetails from '@/components/PageDetails';
import PageMenu from '@/components/PageMenu';
import PageSidebar, { SidebarHeader } from '@/components/PageSidebar';
import CompositionCanvas from '@/components/CompositionCanvas';
import LayoutCanvas from '@/components/LayoutCanvas';
import EntryActions from '@/components/EntryActions';
import PreviewPanel from '@/components/preview/PreviewPanel';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { countBelow, getPagePath, getSiblings } from '@/hooks/usePageTree';
import { BooleanField } from '@/components/fields/BooleanField';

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
 * Page-only: part ('body' | 'sidebar'; a page's sidebar has its own screen, but
 * is saved and approved as part of the page), pageMap (the tree, for the breadcrumb and URL), preview (from usePreviewPanel; omit
 * for no side-by-side preview), onReorder and orderCount (from usePageTree).
 */
export default function CompositionEditor({
  kind,
  part = 'body',
  onChanged,
  onReorder,
  orderCount,
  pageMap = {},
  preview,
}) {
  const cfg = EDITOR_CONFIG[kind];
  const isSidebar = kind === 'page' && part === 'sidebar';
  const compositionField = isSidebar ? 'sidebar' : cfg.compositionField;
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const api = useApi();
  const { entry, setEntry, loading, error } = useEntry(cfg.type, id);
  const { byId, byName, loading: typesLoading } = useContentTypes();
  const {
    blocks,
    updateBlock,
    loading: blocksLoading,
  } = useCompositionBlocks(entry?.fields?.[compositionField]);
  const { approve, approving, error: approveError } = useApprove(entry, (updated) => {
    setEntry(updated);
    onChanged?.();
  });

  // A saved block is a change to the page or layout it is on. (Another one may
  // be open by the time the save finishes.)
  function handleBlockSaved(blockId, updated) {
    updateBlock(blockId, updated);
    setEntry((prev) =>
      prev?.id === entry.id
        ? {
            ...prev,
            unpublished_changes: true,
            ...(isSidebar && { unpublished_sidebar: true }),
          }
        : prev,
    );
  }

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
      onChanged?.(); // also after a failure, which may have saved some blocks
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
  }); // no deps: handleSave is new on every render

  const { deleteEntry } = useDeleteEntry(cfg.type, id, () => {
    allowLeave();
    onChanged?.();
    navigate(`/${kind}s`); // back to the pages tree / layouts list
  });
  // EntryActions hides the menu when onDelete is undefined
  const onDelete = isApprover
    ? () => deleteEntry(entry?.fields?.[cfg.titleField] || cfg.placeholder, countBelow(pageMap[id]))
    : undefined;

  // Save a partial set of fields merged onto the rest. True if that worked.
  async function handleSaveFields(partial) {
    try {
      const data = await api(`/editor/entries/${cfg.type}/${id}`, {
        method: 'PUT',
        body: { fields: { ...entry.fields, ...partial } },
      });
      // Rendered at once, so a save of the document right after this one is
      // merged into these fields and not the ones before.
      flushSync(() => setEntry(data.data));
      onChanged?.();
      return true;
    } catch (err) {
      setSaveError(err.message);
      return false;
    }
  }

  // Between a page and its sidebar, unsaved work is saved instead of asking.
  async function saveAndGo(to) {
    if (dirty) {
      if (!(await handleSave())) return;
      allowLeave();
    }
    navigate(to);
  }
  const saveFirst = (to) => (event) => {
    if (!dirty || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    saveAndGo(to);
  };

  // Off only hides the sidebar: its blocks stay on the page.
  const toggleSidebar = (on) => handleSaveFields({ hasSidebar: on });

  const createLink = useCreateLink(onChanged);
  async function handleAddLink() {
    try {
      const linkId = await createLink(id);
      await saveAndGo(`/links/${linkId}`);
    } catch (err) {
      setSaveError(err.message);
    }
  }

  // The preview has the section menu in it, which a new order changes.
  useEffect(() => {
    if (orderCount) previewRef.current?.refresh();
  }, [orderCount]);

  // Throws if the server refuses the slug; the URL form shows why.
  async function handleSaveSlug(slug) {
    const { data } = await api(`/editor/entries/page/${id}`, { method: 'PUT', body: { slug } });
    setEntry((prev) => (prev?.id === data.id ? data : prev));
    onChanged?.();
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
  const above = getPagePath(entry.parent_id, pageMap);
  const crumbs = [
    cfg.rootCrumb,
    ...above.map((page) => ({
      label: page.fields?.title || 'Untitled',
      to: `/pages/${page.id}`,
    })),
    ...(isSidebar
      ? [{ label: title, to: `/pages/${id}`, onClick: saveFirst(`/pages/${id}`) }, { label: 'Sidebar' }]
      : [{ label: title }]),
  ];
  const canEdit = user?.role !== 'viewer';
  const sidebarOff = isSidebar && !entry.fields?.hasSidebar;
  const previewOpen = !!preview?.open;

  return (
    // --gutter is the side padding shared by everything in the editor column
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
        previewOpen ? '[--gutter:3.75rem] lg:[--gutter:2.75rem]' : '[--gutter:3.75rem]'
      }`}
    >
      <Breadcrumb items={crumbs} />
      {isSidebar ? (
        <SidebarHeader
          page={entry}
          pagesBelow={countBelow(pageMap[id])}
          onToggle={canEdit ? toggleSidebar : undefined}
          onBack={saveFirst(`/pages/${id}`)}
        />
      ) : (
        <EntryHeader
          entry={entry}
          titleField={cfg.titleField}
          placeholder={cfg.placeholder}
          onSaveFields={handleSaveFields}
        >
          {kind === 'page' && (
            <PageDetails
              page={entry}
              byId={byId}
              pagesBelow={countBelow(pageMap[id])}
              onSlugChange={canEdit ? handleSaveSlug : undefined}
              onLayoutChange={(layoutId) => handleSaveFields({ layout: layoutId })}
            >
              <PageMenu
                page={entry}
                section={above.findLast((page) => page.fields?.sectionMenu)}
                siblings={getSiblings(id, pageMap)}
                onChange={canEdit ? handleSaveFields : undefined}
                onReorder={isApprover ? onReorder : undefined}
                onAddLink={canEdit ? handleAddLink : undefined}
              />
              <PageSidebar
                page={entry}
                source={above.findLast((page) => page.fields?.hasSidebar)}
                onToggle={canEdit ? toggleSidebar : undefined}
                onOpen={saveFirst(`/pages/${id}/sidebar`)}
              />
            </PageDetails>
          )}
        </EntryHeader>
      )}
      <EntryActions
        entry={entry}
        lastSavedAt={lastSavedAt}
        previewUrl={kind === 'page' ? `/preview/page/${id}` : undefined}
        previewOpen={previewOpen}
        onTogglePreview={preview?.toggle}
        note={isSidebar ? 'Goes live when the page is approved' : undefined}
        dirty={dirty}
        saving={saving}
        onSave={kind === 'page' && canEdit ? handleSave : undefined}
        saveError={saveError}
        canApprove={dirty || getDisplayStatus(entry).letter !== 'P'}
        // Both act on the whole page, so they are on its main screen only.
        onApprove={isApprover && !isSidebar ? handleApprove : undefined}
        approving={approving}
        approveError={approveError}
        onDelete={isSidebar ? undefined : onDelete}
      />

      {/* Must not shrink, or the sticky preview runs out of room to stick in. */}
      <div className="flex flex-[1_0_auto] items-start">
        {kind === 'page' ? (
          <div
            inert={sidebarOff}
            className={`min-w-0 flex-1 self-stretch ${sidebarOff ? 'opacity-50' : ''}`}
          >
            <CompositionCanvas
              page={entry}
              field={compositionField}
              blocks={blocks}
              blocksLoading={blocksLoading}
              documentRef={documentRef}
              onDirtyChange={setDirty}
              onEdit={() => previewRef.current?.refresh()}
              onPageSaved={setEntry}
              onBlockSaved={handleBlockSaved}
            />
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col self-stretch xl:flex-row">
            <div className="min-w-0 flex-1 px-(--gutter) py-7.5 xl:pr-7.5">
              <LayoutCanvas
                layout={entry}
                blocks={blocks}
                blocksLoading={blocksLoading}
                schema={schema}
                byId={byId}
                byName={byName}
                onBlockSaved={(blockId, updated) => {
                  handleBlockSaved(blockId, updated);
                  onChanged?.();
                }}
                onLayoutSaved={(updated) => {
                  setEntry(updated);
                  onChanged?.();
                }}
                onReorder={({ composition, slotPosition }) =>
                  handleSaveFields({ composition, slotPosition })
                }
              />
            </div>
            <aside
              aria-label="Layout settings"
              className="order-first flex shrink-0 flex-col gap-5 border-b border-line px-(--gutter) py-7.5 xl:order-none xl:w-85 xl:border-b-0 xl:border-l xl:pl-7.5"
            >
              <BooleanField
                name="isDefault"
                schema={{
                  label: 'Default layout',
                  description: 'Used by pages with no layout set.',
                }}
                value={!!entry.fields?.isDefault}
                onChange={(val) => handleSaveFields({ isDefault: val })}
              />
            </aside>
          </div>
        )}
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

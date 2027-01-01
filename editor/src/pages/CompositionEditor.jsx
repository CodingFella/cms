// editor/src/pages/CompositionEditor.jsx

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { useEntry } from '@/hooks/useEntry';
import { usePageSidebar } from '@/hooks/usePageSidebar';
import { useCompositionBlocks } from '@/hooks/useCompositionBlocks';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useApprove } from '@/hooks/useApprove';
import { useShownErrors } from '@/hooks/useShownErrors';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { newEntryUrl } from '@/hooks/useCreateTreeEntry';
import { useRecordFields } from '@/hooks/useRecordFields';
import { inListsOnly } from '@/utils/records';
import { canPublish } from '@/utils/status';
import { APPROVER_ROLES, canDelete } from '@/utils/roles';
import { findErrors, isDraft } from '@/utils/validate';
import EntryHeader from '@/components/EntryHeader';
import RecordFields from '@/components/RecordFields';
import { DepartmentHeader } from '@/components/PageDepartment';
import PageDetails from '@/components/PageDetails';
import { SidebarFixedParts, SidebarHeader } from '@/components/PageSidebar';
import CompositionCanvas from '@/components/CompositionCanvas';
import LayoutCanvas from '@/components/LayoutCanvas';
import EntryActions from '@/components/EntryActions';
import PreviewPanel from '@/components/preview/PreviewPanel';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { countBelow, getPagePath, treeUrl } from '@/hooks/usePageTree';
import { BooleanField } from '@/components/fields/BooleanField';
import { Field } from '@/components/fields/Field';
import { SelectInput } from '@/components/fields/SelectInput';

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

// The key of a record's or department's own fields, beside those of blocks.
const DETAILS = 'details';

/** What the screen with a page's department details shows. */
const departmentFields = (schema) =>
  Object.keys(schema.fields).filter(
    (name) => name.startsWith('department') && name !== 'departmentStart',
  );

/**
 * CompositionEditor — the shared editor shell for pages and layouts. Owns entry
 * fetch, block resolution, approval, header, and actions; delegates the
 * domain-specific middle to CompositionCanvas (page) or LayoutCanvas (layout).
 *
 * Props: kind ('page' | 'layout'), onChanged (refresh the owning list), onErrorCounts
 * (({ id, counts } | null) => void, for the page tree: the errors that show here now).
 * Page-only: part ('body' | 'sidebar' | 'department'; a page's sidebar and department
 * details have screens of their own, but are saved and approved as part of the
 * page), pageMap (the tree, for the breadcrumb and URL), preview (from usePreviewPanel; omit
 * for no side-by-side preview), orderCount (from usePageTree), collection ({ name,
 * label } for a story or person, which is a page with more fields; give it a `key`).
 */
export default function CompositionEditor({
  kind,
  collection,
  part = 'body',
  onChanged,
  onErrorCounts,
  orderCount,
  pageMap = {},
  preview,
}) {
  const cfg = collection
    ? {
        ...EDITOR_CONFIG.page,
        type: collection.name,
        rootCrumb: { label: collection.label, to: `/records/${collection.name}` },
      }
    : EDITOR_CONFIG[kind];
  const isSidebar = kind === 'page' && part === 'sidebar';
  const isDepartment = kind === 'page' && part === 'department';
  const isMain = !isSidebar && !isDepartment;
  const compositionField = isSidebar ? 'sidebar' : cfg.compositionField;
  const { id } = useParams();
  const { state: arrival } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const api = useApi();
  const { entry, setEntry, loading, error } = useEntry(cfg.type, id);
  const { byId, byName, loading: typesLoading } = useContentTypes();
  const { sidebar, error: sidebarError } = usePageSidebar(
    kind === 'page' ? entry : undefined,
    orderCount,
  );
  const {
    blocks,
    updateBlock,
    loading: blocksLoading,
  } = useCompositionBlocks(entry?.fields?.[compositionField]);
  const { approve, approving, error: approveError, refused } = useApprove(entry, (updated) => {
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
  const [textDirty, setTextDirty] = useState(false);
  const record = useRecordFields(entry?.fields, saveFields, () => previewRef.current?.refresh());
  const dirty = textDirty || record.dirty;
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const allowLeave = useUnsavedGuard(dirty);

  // Errors in the details of a record or department, and in the blocks of a layout. The
  // page document has its own.
  const shownErrors = useShownErrors();
  const [documentErrors, setDocumentErrors] = useState(null); // null: not loaded
  const schema = byId[entry?.content_type_id]?.schema;
  const detailErrors = shownErrors.shown(
    DETAILS,
    entry && (record.dirty || entry.unpublished_changes || !entry.approved_revision_id)
      ? findErrors(schema, record.fields, byName)
      : {},
  );
  const layoutErrors =
    kind === 'layout' &&
    blocks.reduce((count, { id: blockId, entry: block }) => {
      if (!block || !isDraft(block)) return count;
      const errors = findErrors(byId[block.content_type_id]?.schema, block.fields, byName);
      return count + Object.keys(shownErrors.shown(blockId, errors)).length;
    }, 0);
  // What shows on this screen, and for the rest what the server found.
  const errorCounts = {
    ...entry?.error_counts,
    details: Object.keys(detailErrors).length,
    ...(documentErrors !== null &&
      !(isSidebar && sidebar?.type === 'none') && { [compositionField]: documentErrors }),
    ...(layoutErrors !== false && { [compositionField]: layoutErrors }),
  };
  const hasErrors = Object.values(errorCounts).some(Boolean);

  // As text, because the object is a new one on every render.
  const countsText = entry && JSON.stringify(errorCounts);
  const entryId = entry?.id;
  useEffect(() => {
    if (!countsText) return;
    onErrorCounts?.({ id: entryId, counts: JSON.parse(countsText) });
    return () => onErrorCounts?.(null);
  }, [entryId, countsText, onErrorCounts]);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    let failure = null;
    // One that can't be saved doesn't keep the other from it. There is no document on
    // the screen with department details.
    for (const save of [record.save, () => documentRef.current?.save()]) {
      try {
        await save();
      } catch (err) {
        failure ??= err;
      }
    }
    if (failure) setSaveError(failure.message);
    setSaving(false);
    onChanged?.(); // also after a failure, which may have saved some blocks
    return !failure;
  }

  // Approving publishes what is on screen, so save that first.
  async function handleApprove() {
    // If that is refused, nothing may stay hidden of what is in the way.
    shownErrors.showAll();
    documentRef.current?.showAllErrors();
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
    navigate(cfg.rootCrumb.to); // back to the list it was in
  });
  // EntryActions hides the menu when onDelete is undefined
  const onDelete = canDelete(user, entry)
    ? () => deleteEntry(entry?.fields?.[cfg.titleField] || cfg.placeholder, countBelow(pageMap[id]))
    : undefined;

  // Save a partial set of fields merged onto the rest. Throws if refused.
  async function saveFields(partial) {
    const data = await api(`/editor/entries/${cfg.type}/${id}`, {
      method: 'PUT',
      body: { fields: { ...entry.fields, ...partial } },
    });
    // Rendered at once, so a save of the document right after this one is
    // merged into these fields and not the ones before.
    flushSync(() => setEntry(data.data));
    onChanged?.();
  }

  // The same for settings that save on change. True if that worked.
  async function handleSaveFields(partial) {
    try {
      await saveFields(partial);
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

  // The preview has the section navigation in it, which a new order changes.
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

  const title = entry.fields?.[cfg.titleField] || cfg.placeholder;
  const url = kind === 'page' && treeUrl(entry);
  // Ancestors come from the tree; the open entry's own title from the entry,
  // which is fresher right after a rename.
  const above = getPagePath(entry.parent_id, pageMap);
  const crumbs = [
    cfg.rootCrumb,
    // A story or person isn't in the tree, but in a list of its own.
    ...(collection ? [] : above).map((page) => ({
      label: page.fields?.title || 'Untitled',
      to: `/pages/${page.id}`,
    })),
    ...(isMain
      ? [{ label: title }]
      : [
          { label: title, to: url, onClick: saveFirst(url) },
          { label: isSidebar ? 'Sidebar' : 'Department details' },
        ]),
  ];
  const canEdit = user?.role !== 'viewer';
  const sidebarHidden = isSidebar && sidebar?.type === 'none';
  // Someone in lists only has no page to preview, and nowhere to show a text.
  const isNews = !!entry.from_news;
  const isElsewhere = !!entry.is_elsewhere;
  const listsOnly = !!collection && (isNews || isElsewhere || inListsOnly(schema, record.fields));
  const previewOpen = !!preview?.open && !listsOnly;
  // Such as a program, which is never a page, or a story on another site
  const hasNoText = !!collection && !!schema && (isNews || isElsewhere || !schema.fields[compositionField]);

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
          hidden={sidebarHidden}
          onBack={saveFirst(url)}
        />
      ) : isDepartment ? (
        <DepartmentHeader page={entry} sidebar={sidebar} onBack={saveFirst(url)} />
      ) : (
        <EntryHeader
          entry={entry}
          titleField={cfg.titleField}
          placeholder={cfg.placeholder}
          onSaveFields={handleSaveFields}
          readOnly={isNews}
        >
          {listsOnly && (
            <p className="mt-1.5 text-ink-muted">Only in lists of {collection.label.toLowerCase()}</p>
          )}
          {kind === 'page' && !listsOnly && (
            <PageDetails
              key={id}
              page={entry}
              above={above}
              byId={byId}
              sidebar={sidebar}
              sidebarError={sidebarError}
              pagesBelow={countBelow(pageMap[id])}
              onSlugChange={canEdit ? handleSaveSlug : undefined}
              onChange={canEdit ? handleSaveFields : undefined}
              onOpenSidebar={saveFirst(`${url}/sidebar`)}
              onOpenDepartment={saveFirst(`${url}/department`)}
            />
          )}
        </EntryHeader>
      )}
      <EntryActions
        entry={{ ...entry, error_counts: errorCounts }}
        lastSavedAt={lastSavedAt}
        previewUrl={kind === 'page' && !listsOnly ? `/preview/page/${id}` : undefined}
        previewOpen={previewOpen}
        onTogglePreview={listsOnly ? undefined : preview?.toggle}
        note={isMain ? undefined : 'Goes live when the page is published'}
        dirty={dirty}
        saving={saving}
        onSave={kind === 'page' && canEdit ? handleSave : undefined}
        saveError={saveError}
        canApprove={dirty || canPublish(entry)}
        // These act on the whole page, so they are on its main screen only.
        onApprove={isApprover && isMain ? handleApprove : undefined}
        approving={approving}
        // Once the errors are corrected, there is nothing left to tell.
        approveError={refused && !hasErrors ? null : approveError}
        onAdd={
          kind === 'page' && !collection && canEdit && isMain
            ? () => saveAndGo(newEntryUrl(id))
            : undefined
        }
        onDelete={isMain ? onDelete : undefined}
      />

      {/* Must not shrink, or the sticky preview runs out of room to stick in. */}
      <div className="flex flex-[1_0_auto] items-start">
        {isDepartment || hasNoText ? (
          <div className="min-w-0 flex-1 self-stretch px-(--gutter) py-7.5">
            {schema && (
              <RecordFields
                schema={schema}
                {...(isDepartment && {
                  title: 'Name, menu and footer',
                  only: departmentFields(schema),
                })}
                fields={record.fields}
                onChange={record.change}
                errors={detailErrors}
                events={shownErrors.eventsFor(DETAILS, detailErrors)}
                disabled={!canEdit}
                pageMap={pageMap}
                isNews={isNews}
                isElsewhere={isElsewhere}
                canDelete={!!onDelete}
              />
            )}
          </div>
        ) : kind === 'page' ? (
          <div
            inert={sidebarHidden}
            className={`min-w-0 flex-1 self-stretch ${sidebarHidden ? 'opacity-50' : ''}`}
          >
            <CompositionCanvas
              page={entry}
              field={compositionField}
              blocks={blocks}
              blocksLoading={blocksLoading}
              hasSidebar={sidebar?.hasColumn}
              documentRef={documentRef}
              // Kept, but out of sight, unless an error in it is in the way.
              hidden={listsOnly && !documentErrors}
              // The title was just given, so writing comes next (see NewEntry).
              autoFocus={!!arrival?.startWriting}
              onDirtyChange={setTextDirty}
              onErrorCountChange={setDocumentErrors}
              onEdit={() => previewRef.current?.refresh()}
              onPageSaved={setEntry}
              onBlockSaved={handleBlockSaved}
            >
              {collection && !isSidebar && schema && (
                <RecordFields
                  schema={schema}
                  fields={record.fields}
                  onChange={record.change}
                  errors={detailErrors}
                  events={shownErrors.eventsFor(DETAILS, detailErrors)}
                  disabled={!canEdit}
                  pageMap={pageMap}
                  slug={entry.slug}
                />
              )}
              {isSidebar && sidebar && (
                <SidebarFixedParts page={entry} sidebar={sidebar} byId={byId} />
              )}
            </CompositionCanvas>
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
                shownErrors={shownErrors}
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
              <Field
                name="sidebarType"
                schema={schema.fields.sidebarType}
                htmlFor="layout-sidebar"
              >
                <SelectInput
                  id="layout-sidebar"
                  value={entry.fields?.sidebarType || 'inherit'}
                  onChange={(e) => handleSaveFields({ sidebarType: e.target.value })}
                >
                  {schema.fields.sidebarType.values.map((value) => (
                    <option key={value} value={value}>
                      {schema.fields.sidebarType.labels[value]}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </aside>
          </div>
        )}
        {previewOpen && (
          <PreviewPanel
            ref={previewRef}
            page={entry}
            documentRef={documentRef}
            fieldsRef={(collection && isMain) || isDepartment ? record.unsavedRef : undefined}
            panel={preview}
          />
        )}
      </div>
    </div>
  );
}

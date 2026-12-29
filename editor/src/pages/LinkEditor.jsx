// editor/src/pages/LinkEditor.jsx

import { useState } from 'react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useApi } from '@/hooks/useApi';
import { useApprove } from '@/hooks/useApprove';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useDeleteEntry } from '@/hooks/useDeleteEntry';
import { useEntry } from '@/hooks/useEntry';
import { getPagePath, getSiblings, treeLabel, treeUrl } from '@/hooks/usePageTree';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { getDisplayStatus } from '@/utils/status';
import { APPROVER_ROLES } from '@/utils/roles';
import EntryActions from '@/components/EntryActions';
import MoveButtons from '@/components/MoveButtons';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { FieldRenderer } from '@/components/fields/FieldRenderer';

const FIELDS = ['label', 'url'];

/**
 * LinkEditor - a link in the page tree: an item of section navigation that leads to
 * a page elsewhere. It has no content, so this is a small form.
 */
export default function LinkEditor() {
  const { id } = useParams();
  const { pageMap, refreshPages, reorderPages } = useOutletContext();
  const { user } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const { entry, setEntry, loading, error } = useEntry('link', id);
  const { byId, loading: typesLoading } = useContentTypes();

  // Only what was changed here; the rest comes from the entry.
  const [draft, setDraft] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [shownId, setShownId] = useState(id);
  if (shownId !== id) {
    setShownId(id);
    setDraft({});
    setErrors({});
    setSaveError(null);
  }

  const fields = { ...entry?.fields, ...draft };
  const dirty = FIELDS.some((name) => (fields[name] || '') !== (entry?.fields[name] || ''));
  const allowLeave = useUnsavedGuard(dirty);
  const isApprover = APPROVER_ROLES.includes(user?.role);
  const canEdit = user?.role !== 'viewer';

  const { approve, approving, error: approveError } = useApprove(entry, (updated) => {
    setEntry(updated);
    refreshPages();
  });
  const { deleteEntry } = useDeleteEntry('link', id, () => {
    allowLeave();
    refreshPages();
    navigate(entry.parent_id ? `/pages/${entry.parent_id}` : '/pages');
  });

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    setErrors({});
    try {
      const { data } = await api(`/editor/entries/link/${id}`, { method: 'PUT', body: { fields } });
      setEntry(data);
      setDraft({});
      refreshPages();
      return true;
    } catch (err) {
      setErrors(err.fields || {});
      setSaveError(err.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    if (dirty && !(await handleSave())) return;
    await approve();
  }

  if (loading || typesLoading) {
    return <div className="flex flex-1 items-center justify-center text-ink-muted">Loading...</div>;
  }
  if (error || !entry) {
    return <div className="flex flex-1 items-center justify-center text-danger-ink">{error}</div>;
  }

  const above = getPagePath(entry.parent_id, pageMap);
  const section = above.findLast((page) => page.fields?.sectionMenu);
  const schema = byId[entry.content_type_id].schema;
  const complete = FIELDS.every((name) => fields[name]?.trim());

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]">
      <Breadcrumb
        items={[
          { label: 'Pages', to: '/pages' },
          ...above.map((page) => ({ label: treeLabel(page), to: treeUrl(page) })),
          { label: treeLabel(entry) },
        ]}
      />
      <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
        <h1 className="truncate border-b border-transparent text-[32px] leading-10 font-medium">
          {treeLabel(entry)}
        </h1>
        <p className="mt-1.5 text-ink-muted">
          {section
            ? `A link in the ${treeLabel(section)} navigation`
            : 'A link that shows once a page above it starts section navigation'}
        </p>
      </div>
      <EntryActions
        entry={entry}
        lastSavedAt={entry.updated_at}
        dirty={dirty}
        saving={saving}
        onSave={canEdit ? handleSave : undefined}
        saveError={saveError}
        canApprove={complete && (dirty || getDisplayStatus(entry).letter !== 'P')}
        onApprove={isApprover ? handleApprove : undefined}
        approving={approving}
        approveError={approveError}
        onDelete={isApprover ? () => deleteEntry(treeLabel(entry)) : undefined}
      />
      <div className="flex max-w-160 flex-col gap-5 px-(--gutter) py-7.5">
        <fieldset disabled={!canEdit} className="flex flex-col gap-5">
          {FIELDS.map((name) => (
            <FieldRenderer
              key={name}
              name={name}
              schema={schema.fields[name]}
              value={fields[name]}
              onChange={(value) => setDraft((prev) => ({ ...prev, [name]: value }))}
              error={errors[name]}
            />
          ))}
        </fieldset>
        {isApprover && (
          <MoveButtons id={id} siblings={getSiblings(id, pageMap)} onReorder={reorderPages} />
        )}
      </div>
    </div>
  );
}

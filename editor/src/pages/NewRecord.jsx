// editor/src/pages/NewRecord.jsx

import { useState } from 'react';
import {
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { newPagePath, useCreateTreeEntry } from '@/hooks/useCreateTreeEntry';
import { treeUrl } from '@/hooks/usePageTree';
import Button from '@/components/Button';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { SectionField } from '@/components/fields/SectionField';
import { titleInputClass } from '@/components/fields/styles';

/**
 * NewRecord - names a story or person, and the section it is in, before it exists.
 * As with pages (NewEntry), leaving here leaves nothing behind.
 */
export default function NewRecord() {
  const { type: name } = useParams();
  const { pageMap, refreshPages, typeList } = useOutletContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { create, creating, error, clearError } = useCreateTreeEntry(refreshPages);
  const [title, setTitle] = useState('');
  const [parentId, setParentId] = useState(params.get('parent') || '');

  const listUrl = `/records/${name}`;
  if (user?.role === 'viewer') return <Navigate to={listUrl} replace />;
  const schema = typeList.types.find((t) => t.name === name)?.schema;
  if (!schema?.collection) return null;

  const label = schema.label.toLowerCase();
  const complete = title.trim() && parentId;
  const cancel = () => navigate(listUrl);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!complete || creating) return;
    const entry = await create(name, { title: title.trim(), ...(schema.fields.body && { body: [] }) }, parentId);
    if (entry) navigate(treeUrl(entry), { replace: true });
  }

  let hint = 'Then choose the section it belongs to';
  if (title.trim() && pageMap[parentId]) {
    hint = schema.listOnly
      ? `Only in lists of ${schema.labelPlural.toLowerCase()}`
      : newPagePath(title, pageMap[parentId]);
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === 'Escape' && !creating && cancel()}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]"
    >
      <Breadcrumb
        items={[{ label: schema.labelPlural, to: listUrl }, { label: title.trim() || `New ${label}` }]}
      />
      <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
        <input
          autoFocus
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            clearError();
          }}
          readOnly={creating}
          placeholder={schema.fields.title.label}
          aria-label={schema.fields.title.label}
          aria-describedby="new-record-hint"
          className={titleInputClass}
        />
        <p id="new-record-hint" className="mt-1.5 truncate text-ink-muted">
          {hint}
        </p>
      </div>
      <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-5 border-b border-line bg-white px-(--gutter) whitespace-nowrap">
        <p className="shrink-0 text-ink-muted">Not created yet</p>
        <div className="ml-auto flex min-w-0 items-center gap-2.5">
          {error && (
            <p role="alert" title={error} className="min-w-0 truncate text-danger-ink">
              {error}
            </p>
          )}
          <Button variant="secondary" onClick={cancel} disabled={creating}>
            Cancel
          </Button>
          <Button type="submit" disabled={!complete || creating}>
            {creating ? 'Creating...' : `Create ${label}`}
          </Button>
        </div>
      </div>
      <div className="max-w-160 px-(--gutter) py-7.5">
        <SectionField
          name="parent"
          schema={schema.fields.parent}
          value={parentId}
          pageMap={pageMap}
          onChange={(id) => {
            setParentId(id);
            clearError();
          }}
        />
      </div>
    </form>
  );
}

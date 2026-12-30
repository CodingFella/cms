// editor/src/pages/NewEntry.jsx

import { useEffect, useRef, useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useContentTypes } from '@/hooks/useContentTypes';
import { newPagePath, useCreateTreeEntry } from '@/hooks/useCreateTreeEntry';
import { getPagePath, treeLabel, treeUrl } from '@/hooks/usePageTree';
import { toHref } from '@/utils/links';
import Button from '@/components/Button';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { LinkIcon, PageIcon } from '@/components/icons';
import { UrlField } from '@/components/fields/UrlField';
import { titleInputClass } from '@/components/fields/styles';

const KINDS = [
  {
    kind: 'page',
    label: 'Page',
    description: 'Has its own content on this site',
    icon: <PageIcon className="h-3.5 w-3" />,
  },
  {
    kind: 'link',
    label: 'Link',
    description: 'Leads to a page somewhere else',
    icon: <LinkIcon className="h-3 w-3.5" />,
  },
];

/**
 * NewEntry - names a page or link before it exists. It is only created once it
 * is complete, so that leaving here leaves nothing behind. The page tree shows
 * it too, so EditorLayout holds its kind and title.
 */
export default function NewEntry() {
  const { pageMap, refreshPages, newEntry, changeNewEntry } = useOutletContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { key: visit } = useLocation();
  const [params] = useSearchParams();
  const parentId = params.get('parent');
  const { byId } = useContentTypes();
  const { create, creating, error, clearError } = useCreateTreeEntry(refreshPages);
  const [url, setUrl] = useState('');
  const urlRef = useRef(null);
  const formRef = useRef(null);
  // With a mouse, choosing "Link" leads on to its URL. By keyboard it must not,
  // because the arrow keys choose while going through the options.
  const [pointed, setPointed] = useState(false);

  useEffect(() => () => changeNewEntry(null), [changeNewEntry]);

  if (user?.role === 'viewer') return <Navigate to="/pages" replace />;

  const isLink = newEntry.kind === 'link';
  const above = getPagePath(parentId, pageMap);
  const section = above.findLast((page) => page.fields?.sectionMenu);
  const linkFields = Object.values(byId).find(({ schema }) => schema.entryType === 'link')?.schema
    .fields;
  const title = newEntry.title.trim();
  const complete = title && (!isLink || url.trim());

  function cancel() {
    // 'default' is the first screen of this tab, with nothing to go back to.
    if (visit !== 'default') navigate(-1);
    else navigate(parentId ? `/pages/${parentId}` : '/pages', { replace: true });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!complete || creating) return;
    const fields = isLink ? { label: title, url: toHref(url) ?? url.trim() } : { title, body: [] };
    const entry = await create(newEntry.kind, fields, parentId);
    // Replaced, so that Back doesn't lead to this form again.
    if (entry) navigate(treeUrl(entry), { replace: true, state: { startWriting: !isLink } });
  }

  let hint = 'Press Enter to create the page';
  if (isLink) {
    hint = section
      ? `Shows in the ${treeLabel(section)} navigation`
      : 'Shows once a page above it starts section navigation';
  } else if (title) {
    hint = newPagePath(title, above.at(-1));
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === 'Escape' && !creating && cancel()}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]"
    >
      <Breadcrumb
        items={[
          { label: 'Pages', to: '/pages' },
          ...above.map((page) => ({ label: treeLabel(page), to: treeUrl(page) })),
          { label: title || (isLink ? 'New link' : 'New page') },
        ]}
      />
      <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
        <input
          // Choosing another place starts at the title again.
          key={visit}
          autoFocus
          value={newEntry.title}
          onChange={(e) => {
            changeNewEntry({ title: e.target.value });
            clearError();
          }}
          onKeyDown={(e) => {
            // Enter goes on to what is missing.
            if (e.key !== 'Enter' || !isLink || url.trim()) return;
            e.preventDefault();
            urlRef.current?.focus();
          }}
          readOnly={creating}
          maxLength={isLink ? linkFields?.label.maxLength : undefined}
          placeholder={isLink ? 'Link label' : 'Page title'}
          aria-label={isLink ? 'Label' : 'Title'}
          aria-describedby="new-entry-hint"
          className={titleInputClass}
        />
        <p id="new-entry-hint" className="mt-1.5 truncate text-ink-muted">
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
            {creating ? 'Creating...' : `Create ${newEntry.kind}`}
          </Button>
        </div>
      </div>

      {/* Links only show in section navigation, which the top level isn't in. */}
      {parentId && (
        <div className="flex max-w-160 flex-col gap-5 px-(--gutter) py-7.5">
          <fieldset disabled={creating}>
            <legend className="mb-2.5">What is it?</legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {KINDS.map(({ kind, label, description, icon }) => (
                <label
                  key={kind}
                  onPointerDown={() => setPointed(true)}
                  onKeyDown={() => setPointed(false)}
                  className="relative flex cursor-pointer gap-3 rounded-control border border-line-control px-3.5 py-3 hover:border-ink-faint has-checked:border-ink has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-sky"
                >
                  <input
                    type="radio"
                    name="kind"
                    checked={newEntry.kind === kind}
                    onChange={() => {
                      changeNewEntry({ kind });
                      clearError();
                    }}
                    aria-describedby={`new-${kind}-description`}
                    aria-label={label}
                    className="sr-only"
                  />
                  <span className="flex h-5 w-3.5 shrink-0 items-center justify-center text-ink-muted">
                    {icon}
                  </span>
                  <span>
                    <span className="block font-semibold">{label}</span>
                    <span id={`new-${kind}-description`} className="block text-xs text-ink-muted">
                      {description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {isLink && linkFields && (
            <UrlField
              name="url"
              schema={linkFields.url}
              pageId={parentId}
              value={url}
              onChange={(value) => {
                setUrl(value);
                clearError();
              }}
              onEnter={() => formRef.current.requestSubmit()}
              ref={urlRef}
              autoFocus={pointed && !!title}
              readOnly={creating}
            />
          )}
        </div>
      )}
    </form>
  );
}

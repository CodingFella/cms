// editor/src/pages/NewRecord.jsx

import { useRef, useState } from 'react';
import {
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { newPagePath, useCreateTreeEntry } from '@/hooks/useCreateTreeEntry';
import { useExternalStory } from '@/hooks/useExternalStory';
import { useAddNewsStory, useNewsStories } from '@/hooks/useNewsStories';
import { treeUrl } from '@/hooks/usePageTree';
import Button from '@/components/Button';
import { KindPicker } from '@/components/KindPicker';
import { NewsPicker } from '@/components/NewsPicker';
import { RecordFieldGrid } from '@/components/RecordFieldGrid';
import { ExternalLinkIcon, LinkIcon, PageIcon } from '@/components/icons';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { SectionField } from '@/components/fields/SectionField';
import { titleInputClass } from '@/components/fields/styles';

/** @param {string} [site] - The news site */
const sourcesOf = (site) => [
  {
    kind: 'here',
    label: 'New story',
    icon: <PageIcon className="h-3.5 w-3" />,
  },
  ...(site
    ? [
        {
          kind: 'news',
          label: `From ${site}`,
          icon: <LinkIcon className="h-3 w-3.5" />,
        },
      ]
    : []),
  {
    kind: 'external',
    label: 'From another site',
    icon: <ExternalLinkIcon className="size-3" />,
  },
];

/**
 * NewRecord - names a story or person, and the section it is in, before it exists.
 * As with pages (NewEntry), leaving here leaves nothing behind. A story can also come
 * from the news site, which then gives its title and details, or from any other one, where
 * someone fills them in.
 */
export default function NewRecord() {
  const { type: name } = useParams();
  const { pageMap, refreshPages, typeList } = useOutletContext();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { create, creating, error, clearError } = useCreateTreeEntry(refreshPages);
  const addNews = useAddNewsStory();
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('here');
  const [newsLink, setNewsLink] = useState('');
  const news = useNewsStories(source === 'news' ? newsLink : '');
  const [parentId, setParentId] = useState(params.get('parent') || '');
  const formRef = useRef(null);
  const schema = typeList.types.find((t) => t.name === name)?.schema;
  const canLink = !!schema?.fields.externalUrl; // only stories
  const isExternal = canLink && source === 'external';
  const external = useExternalStory({
    active: isExternal,
    schema,
    types: typeList.types,
    newsSite: typeList.newsSite,
    title,
    parentId,
    pageMap,
  });

  const listUrl = `/records/${name}`;
  if (user?.role === 'viewer') return <Navigate to={listUrl} replace />;
  if (!schema?.collection) return null;

  const label = schema.label.toLowerCase();
  const isNews = canLink && source === 'news';
  const isLink = isNews || isExternal;
  const newsStory = news.chosen;
  const shownTitle = isNews ? newsStory?.title || '' : title;
  const busy = creating || addNews.adding;
  const problem = isNews ? addNews.error : error;
  const complete = shownTitle.trim() && parentId && (!isExternal || external.complete);
  const cancel = () => navigate(listUrl);

  function clearErrors() {
    clearError();
    addNews.clearError();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!complete || busy) return;
    if (isExternal && !external.check()) {
      // Once they show
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    const entry = isNews
      ? await addNews.add(newsStory.url, parentId)
      : await create(name, { title: title.trim(), ...(isExternal && external.fields), ...(schema.fields.body && { body: [] }) }, parentId);
    if (entry) navigate(treeUrl(entry), { replace: true });
  }

  let hint = isNews ? 'Its title, photo, date and summary come with it' : 'Then choose the section it belongs to';
  if (isExternal) hint = 'Only in lists of stories, which lead to the other site';
  else if (!isNews && title.trim() && pageMap[parentId]) {
    hint = schema.listOnly
      ? `Only in lists of ${schema.labelPlural.toLowerCase()}`
      : newPagePath(title, pageMap[parentId]);
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onKeyDown={(e) => e.key === 'Escape' && !busy && cancel()}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]"
    >
      <Breadcrumb
        items={[{ label: schema.labelPlural, to: listUrl }, { label: shownTitle.trim() || `New ${label}` }]}
      />
      <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
        <input
          autoFocus={!isNews}
          value={shownTitle}
          onChange={(e) => {
            setTitle(e.target.value);
            clearError();
          }}
          readOnly={busy || isNews}
          placeholder={isNews ? 'Story from the news site' : schema.fields.title.label}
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
          {problem && (
            <p role="alert" title={problem} className="min-w-0 truncate text-danger-ink">
              {problem}
            </p>
          )}
          <Button variant="secondary" onClick={cancel} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={!complete || busy}>
            {busy ? (isLink ? 'Adding...' : 'Creating...') : isLink ? 'Add story' : `Create ${label}`}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-5 px-(--gutter) py-7.5">
        {canLink && (
          <div className={typeList.newsSite ? 'max-w-184' : 'max-w-130'}>
            <KindPicker
              legend="What is it?"
              kinds={sourcesOf(typeList.newsSite)}
              value={source}
              onChange={(kind) => {
                setSource(kind);
                clearErrors();
              }}
              disabled={busy}
            />
          </div>
        )}
        <div className="flex max-w-130 flex-col gap-5">
          {isNews && (
            <NewsPicker
              site={typeList.newsSite}
              value={newsLink}
              onChange={(value) => {
                setNewsLink(value);
                addNews.clearError();
              }}
              news={news}
              disabled={busy}
            />
          )}
          {isExternal ? (
            <RecordFieldGrid
              shown={external.shown}
              fields={{ ...external.fields, parent: parentId }}
              onChange={(field, value) => {
                if (field === 'parent') setParentId(value);
                else external.change(field, value);
                clearErrors();
              }}
              errors={external.errors}
              pageMap={pageMap}
              disabled={busy}
            />
          ) : (
            <SectionField
              name="parent"
              // Without a page here, it has no URL to speak of.
              schema={isNews ? { ...schema.fields.parent, description: 'The page it is below.' } : schema.fields.parent}
              value={parentId}
              pageMap={pageMap}
              onChange={(id) => {
                setParentId(id);
                clearErrors();
              }}
            />
          )}
        </div>
      </div>
    </form>
  );
}

// editor/src/pages/RecordsSection.jsx

import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import Button from '@/components/Button';
import { Field } from '@/components/fields/Field';
import { SectionField } from '@/components/fields/SectionField';
import SectionPath from '@/components/fields/SectionPath';
import { SelectInput } from '@/components/fields/SelectInput';
import { inputClass } from '@/components/fields/styles';
import { ExternalLinkIcon } from '@/components/icons';
import Breadcrumb from '@/components/nav/Breadcrumb';
import StatusBadge from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { treeUrl } from '@/hooks/usePageTree';
import { PAGE_SIZE, useRecords } from '@/hooks/useRecords';
import { useTerms } from '@/hooks/useTerms';
import CompositionEditor from '@/pages/CompositionEditor';
import { formatDay, formatTimeAgo } from '@/utils/time';

const SEARCH_DELAY = 250;

/** The type of the records in the URL, once the types have loaded. */
function useRecordType() {
  const { type: name } = useParams();
  const { typeList } = useOutletContext();
  const type = typeList.types.find((t) => t.name === name && t.schema.collection);
  return { type, loading: typeList.loading };
}

/** RecordEditor - one story, person or policy. @param {{ part?: 'body'|'sidebar' }} props */
export function RecordEditor({ part = 'body' }) {
  const { id, type } = useParams();
  const { type: contentType } = useRecordType();
  const { pageMap, refreshPages, preview } = useOutletContext();
  return (
    <CompositionEditor
      key={id} // its unsaved details belong to one record
      kind="page"
      collection={{ name: type, label: contentType?.schema.labelPlural || '' }}
      part={part}
      pageMap={pageMap}
      onChanged={refreshPages}
      preview={preview}
    />
  );
}

/** RecordsSection - all stories, people or policies, to find one in. */
export default function RecordsSection() {
  const { type, loading } = useRecordType();
  if (!type) {
    return (
      <div className="flex flex-1 items-center justify-center text-ink-muted">
        {loading ? 'Loading...' : 'There is nothing here'}
      </div>
    );
  }
  return <Records key={type.name} type={type} />;
}

/** Picks a term to filter by. Shows nothing for a taxonomy without terms. */
function TermFilter({ name, def, value, onChange }) {
  const { terms, taxonomy, loading } = useTerms(def.taxonomy);
  if (!loading && !terms.length) return null; // while loading, it keeps its place
  return (
    <div className="w-50">
      <Field schema={{ label: taxonomy?.singular || def.label }} htmlFor={`filter-${name}`}>
        <SelectInput id={`filter-${name}`} value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">All</option>
          {terms.map((term) => (
            <option key={term.id} value={term.id}>
              {term.path}
            </option>
          ))}
        </SelectInput>
      </Field>
    </div>
  );
}

function Records({ type }) {
  const { user } = useAuth();
  const { pageMap, typeList } = useOutletContext();
  const { name, schema } = type;
  const hasSource = !!schema.fields.externalUrl;
  // In the URL, so that Back from a story leads to the same list.
  const [params, setParams] = useSearchParams();
  // Without a publish date there is no newest one.
  const { items, total, loading, error } = useRecords(name, params, !schema.fields.publishDate);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pages = Math.ceil(total / PAGE_SIZE);
  const filtered = [...params.keys()].some((key) => key !== 'page');
  const plural = schema.labelPlural.toLowerCase();

  const set = (key, value) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('page');
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  // Not by tag: there can be thousands, too many for a dropdown.
  const termFields = Object.entries(schema.fields).filter(
    ([field, def]) => def.type === 'terms' && field !== 'tags',
  );

  const [search, setSearch] = useState(params.get('search') || '');
  const searched = params.get('search') || '';
  useEffect(() => {
    if (search === searched) return;
    const timer = setTimeout(() => set('search', search), SEARCH_DELAY);
    return () => clearTimeout(timer);
  });

  function goTo(n) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', n);
      return next;
    });
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]">
      <Breadcrumb items={[{ label: schema.labelPlural }]} />
      <div className="flex shrink-0 items-start justify-between gap-5 border-b border-line px-(--gutter) pb-5 pt-1">
        <div>
          <h1 className="text-[32px] font-medium leading-10">{schema.labelPlural}</h1>
          <p className="mt-1.5 text-ink-muted">{schema.description}</p>
        </div>
        {user?.role !== 'viewer' && (
          <Link
            to={`/records/${name}/new`}
            className="mt-1 inline-flex h-8 shrink-0 items-center rounded-control bg-ink px-3 text-white hover:bg-ink-muted"
          >
            New {schema.label.toLowerCase()}
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-5 px-(--gutter) py-7.5">
        {/* With one more filter they share the row evenly, so that they stay on one line. */}
        <div
          className={`flex flex-wrap items-start gap-3.75 ${hasSource ? '*:w-auto *:min-w-35 *:flex-1' : ''}`}
        >
          <div className="min-w-50 flex-1">
            <Field schema={{ label: 'Search' }} htmlFor="filter-search">
              <input
                id="filter-search"
                type="search"
                value={search}
                placeholder={schema.fields.title.label}
                onChange={(e) => setSearch(e.target.value)}
                className={inputClass()}
              />
            </Field>
          </div>
          <div className="min-w-50 flex-1">
            <SectionField
              name="below"
              schema={{ label: 'Section', placeholder: 'All' }}
              value={params.get('below') || ''}
              pageMap={pageMap}
              onChange={(id) => set('below', id)}
            />
          </div>
          {termFields.map(([field, def]) => (
            <TermFilter
              key={field}
              name={field}
              def={def}
              value={params.get(`term-${field}`) || ''}
              onChange={(id) => set(`term-${field}`, id)}
            />
          ))}
          {hasSource && (
            <div>
              <Field schema={{ label: 'Source' }} htmlFor="filter-source">
                <SelectInput
                  id="filter-source"
                  value={params.get('source') || ''}
                  onChange={(e) => set('source', e.target.value)}
                >
                  <option value="">All</option>
                  <option value="here">This site</option>
                  {typeList.newsSite && <option value="news">{typeList.newsSite}</option>}
                  <option value="other">Other sites</option>
                </SelectInput>
              </Field>
            </div>
          )}
          <div className="w-40">
            <Field schema={{ label: 'Status' }} htmlFor="filter-status">
              <SelectInput
                id="filter-status"
                value={params.get('status') || ''}
                onChange={(e) => set('status', e.target.value)}
              >
                <option value="">All</option>
                <option value="published">Published</option>
                <option value="modified">Modified</option>
                <option value="unpublished">Unpublished</option>
              </SelectInput>
            </Field>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-danger-ink">
            {error}
          </p>
        )}
        <p role="status" className="text-ink-muted">
          {loading && !items.length
            ? 'Loading...'
            : total === 0
              ? filtered
                ? 'Nothing found.'
                : `There are no ${plural} yet.`
              : `${total.toLocaleString('en-US')} ${total === 1 ? schema.label.toLowerCase() : plural}`}
        </p>

        {items.length > 0 && (
          <RecordTable type={type} items={items} pageMap={pageMap} dimmed={loading} />
        )}

        {pages > 1 && (
          <nav aria-label={`Pages of ${plural}`} className="flex items-center gap-2.5">
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => goTo(page - 1)}
            >
              Previous
            </Button>
            <span className="tabular-nums">
              Page {page} of {pages.toLocaleString('en-US')}
            </span>
            <Button
              variant="secondary"
              disabled={page >= pages}
              onClick={() => goTo(page + 1)}
            >
              Next
            </Button>
          </nav>
        )}
      </div>
    </div>
  );
}

/** Where the full story is: on this site, or the name of the one that lists lead to. */
function Source({ url }) {
  if (!url || !URL.canParse(url)) return <span className="text-ink-muted">This site</span>;
  const site = new URL(url).hostname.replace(/^www\./, '');
  return (
    <span className="flex items-center gap-1.25">
      <span className="truncate" title={site}>
        {site}
      </span>
      <ExternalLinkIcon className="size-2.75 shrink-0 text-ink-muted" />
    </span>
  );
}

function RecordTable({ type, items, pageMap, dimmed }) {
  const { schema } = type;
  const { publishDate, revisedDate, jobTitle, externalUrl } = schema.fields;
  const dateField = publishDate ? 'publishDate' : revisedDate && 'revisedDate';
  const cell = 'max-w-60 truncate py-2.75 pr-5';

  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-left ${dimmed ? 'opacity-60' : ''}`}>
        <thead className="border-b border-line text-ink-muted">
          <tr>
            {[
              schema.fields.title.label,
              ...(externalUrl ? ['Source'] : []),
              'Section',
              dateField ? schema.fields[dateField].label : jobTitle?.label,
              'Status',
              'Last saved',
            ].map((heading) => (
              <th key={heading} scope="col" className="py-2 pr-5 font-normal whitespace-nowrap">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-line hover:bg-panel">
              <td className="w-1/2 max-w-0 min-w-60 truncate py-2.75 pr-5 font-semibold">
                <Link to={treeUrl(item)} title={item.fields.title} className="hover:underline">
                  {item.fields.title || 'Untitled'}
                </Link>
              </td>
              {externalUrl && (
                <td className="max-w-50 py-2.75 pr-5">
                  <Source url={item.fields.externalUrl} />
                </td>
              )}
              <td className={`${externalUrl ? 'max-w-60' : 'max-w-90'} py-2.75 pr-5`}>
                <SectionPath id={item.parent_id} pageMap={pageMap} oneLine />
              </td>
              <td className={cell}>{dateField ? formatDay(item.fields[dateField]) : item.fields.jobTitle}</td>
              <td className="py-2.75 pr-5 whitespace-nowrap">
                <StatusBadge entry={item} />
              </td>
              <td className="py-2.75 whitespace-nowrap" title={new Date(item.updated_at).toLocaleString()}>
                {formatTimeAgo(item.updated_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

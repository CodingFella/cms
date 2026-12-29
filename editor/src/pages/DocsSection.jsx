// editor/src/pages/DocsSection.jsx

import Markdown from 'react-markdown';
import { Link, Navigate, useParams } from 'react-router-dom';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { DOCS } from '@/utils/docs';

/** DocsSection - the notes in docs/: a list of them, or the open one. */
export default function DocsSection() {
  const { slug } = useParams();
  const doc = DOCS.find((d) => d.slug === slug);

  if (slug && !doc) return <Navigate to="/docs" replace />;

  return (
    // The key scrolls back to the top when another note opens.
    <div
      key={slug || ''}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]"
    >
      <Breadcrumb items={doc ? [{ label: 'Docs', to: '/docs' }, { label: doc.title }] : [{ label: 'Docs' }]} />
      <div className="shrink-0 border-b border-line px-(--gutter) pb-5 pt-1">
        <h1 className="text-[32px] font-medium leading-10">{doc ? doc.title : 'Docs'}</h1>
      </div>
      {doc ? (
        <article className="richtext-body doc-body max-w-180 px-(--gutter) py-7.5">
          <Markdown>{doc.body}</Markdown>
        </article>
      ) : (
        <ul className="px-(--gutter) py-5">
          {DOCS.map(({ slug: to, title }) => (
            <li key={to}>
              <Link to={`/docs/${to}`} className="inline-block py-1.5 underline">
                {title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

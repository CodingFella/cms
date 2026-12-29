// editor/src/components/PageSidebar.jsx

import { Link } from 'react-router-dom';
import { BooleanField } from '@/components/fields/BooleanField';
import { ChevronRight } from '@/components/icons';

const linkClass = 'underline underline-offset-2 hover:text-ink-muted';

/**
 * PageSidebar - under a page's title: turns its sidebar on or off, and links to
 * the sidebar's own screen. A page without one shows the sidebar of the nearest
 * page above that has one, so then it says where that comes from.
 *
 * @param {Object}   page
 * @param {Object}   [source]   - The page above whose sidebar this one shows
 *   while it has none of its own
 * @param {Function} [onToggle] - (on) => void; omit for roles that can't edit
 * @param {Function} [onOpen]   - Click handler for the link to the sidebar
 */
export default function PageSidebar({ page, source, onToggle, onOpen }) {
  const on = !!page.fields?.hasSidebar;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4.5 gap-y-1.5 whitespace-nowrap">
      <span className="h-4 w-px bg-line-control" aria-hidden="true" />
      {!on && source && (
        <>
          <span>
            <span className="text-ink-muted">Sidebar:</span> from{' '}
            {source.fields?.title || 'Untitled'}
          </span>
          <Link to={`/pages/${source.id}/sidebar`} className={linkClass}>
            Edit on {source.fields?.title || 'Untitled'}
          </Link>
        </>
      )}
      <div>
        <BooleanField
          name="hasSidebar"
          schema={{ label: source ? 'Own sidebar' : 'Sidebar' }}
          value={on}
          disabled={!onToggle}
          onChange={onToggle}
        />
      </div>
      {on && (
        <Link
          to={`/pages/${page.id}/sidebar`}
          onClick={onOpen}
          className="flex items-center gap-1.5 hover:underline"
        >
          Edit sidebar
          {page.unpublished_sidebar && (
            <span
              className="size-1.5 rounded-full bg-warning"
              role="img"
              aria-label="Has changes waiting for approval"
              title="Has changes waiting for approval"
            />
          )}
          <ChevronRight className="h-2.5 w-1.5 text-ink-muted" />
        </Link>
      )}
    </div>
  );
}

/**
 * SidebarHeader - the top of a sidebar's own screen, in place of the page's
 * title, URL and layout.
 *
 * @param {Object}   page
 * @param {number}   pagesBelow
 * @param {Function} [onToggle] - See PageSidebar
 * @param {Function} [onBack]   - Click handler for the link to the page
 */
export function SidebarHeader({ page, pagesBelow, onToggle, onBack }) {
  const on = !!page.fields?.hasSidebar;

  return (
    <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
      <h1 className="truncate border-b border-transparent text-[32px] leading-10 font-medium">
        {page.fields?.title || 'Untitled'} sidebar
      </h1>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4.5 gap-y-1.5">
        <Link to={`/pages/${page.id}`} onClick={onBack} className={linkClass}>
          Back to main content
        </Link>
        <div>
          <BooleanField
            name="hasSidebar"
            schema={{ label: 'Sidebar' }}
            value={on}
            disabled={!onToggle}
            onChange={onToggle}
          />
        </div>
        <p role="status" className="text-ink-muted">
          {on
            ? `Shown on ${page.path}${pagesBelow > 0 ? ' and the pages below it' : ''}`
            : 'Off. The content is kept for when you turn it on again.'}
        </p>
      </div>
    </div>
  );
}

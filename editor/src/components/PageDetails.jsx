// editor/src/components/PageDetails.jsx

import { Link } from 'react-router-dom';
import { useLayout } from '@/hooks/useLayout';
import { ReferenceField } from '@/components/fields/ReferenceField';
import { ChevronDown } from '@/components/icons';
import PageUrl from '@/components/PageUrl';
import Popover from '@/components/Popover';
import { getDisplayTitle } from '@/utils/displayTitle';

/**
 * PageDetails - the line under a page's title: its URL, and a menu with its
 * layout and the blocks that layout puts around the page. Those blocks are
 * shared between pages, so they are listed here and edited on the layout.
 *
 * @param {Object}   page
 * @param {Object}   byId           - Content types keyed by id
 * @param {number}   pagesBelow     - See PageUrl
 * @param {Function} [onSlugChange] - See PageUrl
 * @param {ReactNode} [children] - Shown at the end of the line
 * @param {Function} onLayoutChange - (layoutId) => void; '' is the default layout
 */
export default function PageDetails({
  page,
  byId,
  pagesBelow,
  onSlugChange,
  onLayoutChange,
  children,
}) {
  const { beforeSlot, afterSlot, layout, loading, error } = useLayout(page, byId);

  const layoutId = page.fields?.layout || '';
  // The hook still holds the previous layout while a new one loads.
  const ownName = layout?.id === layoutId ? layout.fields?.name || 'Untitled layout' : '...';

  const blocks = [
    ...beforeSlot.map((block) => ({ ...block, place: 'Above' })),
    ...afterSlot.map((block) => ({ ...block, place: 'Below' })),
  ].filter((block) => block.entry);

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-4.5 gap-y-1.5">
      <PageUrl page={page} pagesBelow={pagesBelow} onSlugChange={onSlugChange} />

      <Popover
        trigger={
          <>
            <span className="text-ink-muted">Layout:</span>{' '}
            {layoutId ? ownName : 'Default layout'}
            <ChevronDown className="h-1.5 w-2.5" />
          </>
        }
      >
        {() => (
          <>
            <ReferenceField
              name="layout"
              schema={{
                type: 'reference',
                to: 'layout',
                label: 'Layout',
                placeholder: 'Default layout',
              }}
              value={layoutId}
              onChange={onLayoutChange}
            />

            {error && <p className="text-danger-ink">Could not load the layout: {error}</p>}
            {!error && !loading && !layout && (
              <p className="text-ink-muted">No layout is set as the default.</p>
            )}
            {!error && layout && (
              <div>
                <div className="mb-1.25 flex justify-between gap-4">
                  <span>Around this page</span>
                  <Link
                    to={`/layouts/${layout.id}`}
                    className="underline underline-offset-2 hover:text-ink-muted"
                  >
                    Edit layout
                  </Link>
                </div>
                {blocks.length > 0 && (
                  <ul className="border-t border-line">
                    {blocks.map(({ id, entry, place }) => {
                      const schema = byId[entry.content_type_id]?.schema;
                      return (
                        <li
                          key={id}
                          className="flex min-h-11 items-center gap-2.5 border-b border-line"
                        >
                          <span className="w-11 shrink-0 text-xs text-ink-muted">{place}</span>
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {getDisplayTitle(schema, entry.fields) || schema?.label || 'Block'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="mt-1.75 text-xs text-ink-muted">
                  {blocks.length > 0
                    ? `These blocks come from the ${layout.fields?.name || 'Untitled'} layout, so a change shows on every page that uses it.`
                    : 'This layout adds no blocks around the page.'}
                </p>
              </div>
            )}
          </>
        )}
      </Popover>
      {children}
    </div>
  );
}

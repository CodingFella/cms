// editor/src/components/PageDetails.jsx

import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLayout } from '@/hooks/useLayout';
import { ReferenceField } from '@/components/fields/ReferenceField';
import { ChevronDown } from '@/components/icons';
import StatusBadge from '@/components/StatusBadge';
import { getDisplayStatus } from '@/utils/status';
import { getDisplayTitle } from '@/utils/displayTitle';

// Public site origin. Empty in production (same origin); set via VITE_PUBLIC_URL in dev.
const PUBLIC_BASE = import.meta.env.VITE_PUBLIC_URL || '';

/**
 * PageDetails - the line under a page's title: its path, and a menu with its
 * layout and the blocks that layout puts around the page. Those blocks are
 * shared between pages, so they are listed here and edited on the layout.
 *
 * @param {Object}   page
 * @param {Object}   byId           - Content types keyed by id
 * @param {Function} onLayoutChange - (layoutId) => void; '' is the default layout
 */
export default function PageDetails({ page, byId, onLayoutChange }) {
  const { beforeSlot, afterSlot, layout, loading, error } = useLayout(page, byId);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);

  const layoutId = page.fields?.layout || '';
  // The hook still holds the previous layout while a new one loads.
  const ownName = layout?.id === layoutId ? layout.fields?.name || 'Untitled layout' : '...';
  const hasLive = ['P', 'M'].includes(getDisplayStatus(page).letter);

  const blocks = [
    ...beforeSlot.map((block) => ({ ...block, place: 'Above' })),
    ...afterSlot.map((block) => ({ ...block, place: 'Below' })),
  ].filter((block) => block.entry);

  function handleKeyDown(e) {
    if (e.key !== 'Escape' || !open) return;
    setOpen(false);
    triggerRef.current.focus();
  }

  return (
    <div className="mt-1.5 flex items-center gap-4.5">
      {hasLive ? (
        <a
          href={`${PUBLIC_BASE}${page.path}`}
          target="_blank"
          rel="noopener noreferrer"
          title={page.path}
          className="truncate underline underline-offset-2 hover:text-ink-muted"
        >
          {page.path}
        </a>
      ) : (
        <span className="truncate text-ink-muted" title={`${page.path} (not published yet)`}>
          {page.path}
        </span>
      )}

      <div className="relative shrink-0" onKeyDown={handleKeyDown}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="-mx-2 -my-0.75 flex items-center gap-1.5 rounded-control px-2 py-0.75 hover:bg-panel"
        >
          <span className="text-ink-muted">Layout:</span>{' '}
          {layoutId ? ownName : 'Default layout'}
          <ChevronDown className="h-1.5 w-2.5" />
        </button>

        {open && (
          <>
            {/* Click-outside backdrop; both sit above the sticky action bar */}
            <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
            <div className="absolute -left-2 top-7 z-20 flex w-85 flex-col gap-5 rounded border border-line-strong bg-white p-5 shadow-lg">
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
                            <StatusBadge entry={entry} />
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
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// editor/src/components/nav/Breadcrumb.jsx

import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from '@/components/icons';

/**
 * Breadcrumb - trail to the open entry. Clears the menu button, which sits in
 * the gutter while the navigation is closed.
 *
 * @param {{ label: string, to?: string, onClick?: Function }[]} items - Root
 *   first; the last is the open entry and isn't a link
 */
export default function Breadcrumb({ items }) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex h-14 shrink-0 items-center gap-1.5 overflow-hidden px-(--gutter) whitespace-nowrap group-data-[nav=closed]/shell:pl-[max(var(--gutter),3.5rem)]"
    >
      {items.map((item, i) => {
        const isLast = i === items.length - 1;
        return (
          <Fragment key={item.to || 'current'}>
            {i > 0 && <ChevronRight className="h-2.5 w-1.5 shrink-0 text-ink-muted" />}
            {isLast ? (
              <span className="truncate font-semibold" aria-current="page">
                {item.label}
              </span>
            ) : (
              <Link to={item.to} onClick={item.onClick} className="hover:underline">
                {item.label}
              </Link>
            )}
          </Fragment>
        );
      })}
    </nav>
  );
}

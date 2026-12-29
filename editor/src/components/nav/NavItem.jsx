// editor/src/components/nav/NavItem.jsx

import { Link } from 'react-router-dom';
import { ChevronRight } from '@/components/icons';
import { getDisplayStatus } from '@/utils/status';

/**
 * NavItem - one page, layout or content type in the sidebar.
 *
 * @param {string}    to         - Editor route
 * @param {Object}    [entry]    - For the "not published" dot; content types have none
 * @param {string}    label
 * @param {boolean}   selected
 * @param {number}    [depth=0]  - Tree depth, for indentation
 * @param {boolean}   [expanded] - Set only for items with children
 * @param {Function}  [onToggle] - Expand or collapse the children
 * @param {ReactNode} [children] - Extra content after the label
 * @param {ReactNode} [action]   - Control at the end of the row
 */
export default function NavItem({
  to,
  entry,
  label,
  selected,
  depth = 0,
  expanded,
  onToggle,
  children,
  action,
}) {
  const status = entry && getDisplayStatus(entry);

  return (
    <div
      className="relative flex items-center"
      style={{ paddingLeft: depth * 13 }}
    >
      {selected && (
        <span className="absolute -left-5 h-4 w-0.5 rounded-r-full bg-ink" aria-hidden="true" />
      )}
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${label}`}
          className="-ml-1.5 flex h-6 w-4.75 shrink-0 items-center justify-center text-ink-muted hover:text-ink"
        >
          <ChevronRight className={`h-2 w-1.25 transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </button>
      ) : (
        <span className="w-3.25 shrink-0" aria-hidden="true" />
      )}
      <Link
        to={to}
        aria-current={selected ? 'page' : undefined}
        className={`flex min-w-0 flex-1 items-center gap-2 py-0.75 hover:underline ${
          selected ? 'font-semibold' : ''
        }`}
      >
        <span className="truncate">{label}</span>
        {children}
        {status && status.letter !== 'P' && (
          <span
            className={`size-1.5 shrink-0 rounded-full ${status.bg}`}
            role="img"
            aria-label={status.label}
            title={status.label}
          />
        )}
      </Link>
      {action}
    </div>
  );
}

// editor/src/components/Sidebar.jsx

import NavGroup from '@/components/nav/NavGroup';
import NavItem from '@/components/nav/NavItem';
import PageTree from '@/components/nav/PageTree';
import { PlusCircleIcon } from '@/components/icons';

/**
 * Sidebar - the editor's one navigation: the page tree, layouts, and log out.
 *
 * @param {Array}    pages          - Root pages, each with nested `children`
 * @param {Object}   pageMap        - Pages keyed by id
 * @param {Array}    layouts        - Layout entries
 * @param {string}   [selectedId]   - Id of the open page or layout
 * @param {Function} onCreateLayout
 * @param {Function} onLogout
 */
export default function Sidebar({
  pages,
  pageMap,
  layouts,
  selectedId,
  onCreateLayout,
  onLogout,
}) {
  return (
    <nav
      aria-label="Main"
      className="flex w-68.75 shrink-0 flex-col overflow-y-auto border-r border-line px-5 pb-10 pt-14"
    >
      <NavGroup label="Pages">
        <PageTree pages={pages} pageMap={pageMap} selectedId={selectedId} />
      </NavGroup>

      <NavGroup
        label="Layouts"
        action={
          <button
            type="button"
            onClick={onCreateLayout}
            aria-label="New layout"
            title="New layout"
            className="hover:text-ink"
          >
            <PlusCircleIcon className="size-4" />
          </button>
        }
      >
        {layouts.map((layout) => (
          <NavItem
            key={layout.id}
            to={`/layouts/${layout.id}`}
            entry={layout}
            label={layout.fields?.name || 'Untitled layout'}
            selected={layout.id === selectedId}
          >
            {layout.fields?.isDefault && (
              <span className="shrink-0 text-xs font-normal text-ink-muted">default</span>
            )}
          </NavItem>
        ))}
      </NavGroup>

      <button
        type="button"
        onClick={onLogout}
        className="mt-auto self-start text-ink-muted hover:text-ink hover:underline"
      >
        Log out
      </button>
    </nav>
  );
}

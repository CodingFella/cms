// editor/src/components/Sidebar.jsx

import { Link, NavLink, useLocation } from 'react-router-dom';
import NavGroup from '@/components/nav/NavGroup';
import NavItem from '@/components/nav/NavItem';
import PageTree from '@/components/nav/PageTree';
import { PlusCircleIcon, PlusIcon } from '@/components/icons';
import { withOpenErrors } from '@/utils/status';
import { newEntryUrl } from '@/hooks/useCreateTreeEntry';

/** Blocks first, then the built-in types, each by label. */
function sortTypes(types) {
  const rank = (t) => (t.entryType === 'block' ? 0 : 1);
  const label = (t) => t.schema.label || t.name;
  return [...types].sort((a, b) => rank(a) - rank(b) || label(a).localeCompare(label(b)));
}

/**
 * Sidebar - the editor's one navigation: the page tree, layouts,
 * stories and people, taxonomies, content types, deleted pages, media, docs, and log out.
 *
 * @param {Array}    pages          - Root pages, each with nested `children`
 * @param {Object}   pageMap        - Pages keyed by id
 * @param {Object}   [newEntry]     - See PageTree
 * @param {boolean}  [canAdd]
 * @param {Function} [onReorderPages] - See PageTree
 * @param {boolean}  [canRestore]   - Whether to link to the deleted pages
 * @param {Array}    layouts        - Layout entries
 * @param {string}   [selectedId]   - Id of the open page or layout
 * @param {Object}   [openErrors]   - { id, counts }: the errors that show on it now
 * @param {Array}    collections    - Content types of stories and people
 * @param {Array}    taxonomies     - From useTaxonomies
 * @param {Array}    [types]        - Content types; omit for roles that can't see them
 * @param {string}   [selectedType] - Name of the open type, or 'new'
 * @param {boolean}  [canCreateType]
 * @param {Function} onCreateLayout
 * @param {Function} onLogout
 */
export default function Sidebar({
  pages,
  pageMap,
  newEntry,
  canAdd,
  onReorderPages,
  canRestore,
  layouts,
  selectedId,
  openErrors,
  collections,
  taxonomies,
  types,
  selectedType,
  canCreateType,
  onCreateLayout,
  onLogout,
}) {
  const { pathname } = useLocation();

  return (
    <nav
      aria-label="Main"
      className="flex w-68.75 shrink-0 flex-col overflow-y-auto border-r border-line px-5 pb-10 pt-14"
    >
      <NavGroup
        label="Pages"
        action={
          canAdd && (
            <Link
              to={newEntryUrl()}
              replace={!!newEntry}
              aria-label="Add section"
              title="Add section"
              className="hover:text-ink"
            >
              <PlusCircleIcon className="size-4" />
            </Link>
          )
        }
      >
        <PageTree
          pages={pages}
          pageMap={pageMap}
          selectedId={selectedId}
          openErrors={openErrors}
          newEntry={newEntry}
          canAdd={canAdd}
          onReorder={onReorderPages}
        />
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
            entry={withOpenErrors(layout, openErrors)}
            label={layout.fields?.name || 'Untitled layout'}
            selected={layout.id === selectedId}
          >
            {layout.fields?.isDefault && (
              <span className="shrink-0 text-xs font-normal text-ink-muted">default</span>
            )}
          </NavItem>
        ))}
      </NavGroup>

      <NavGroup label="Collections">
        {collections.map(({ name, schema }) => {
          const to = `/records/${name}`;
          const label = `New ${schema.label.toLowerCase()}`;
          return (
            <NavItem
              key={name}
              to={to}
              label={schema.labelPlural}
              selected={pathname === to || pathname.startsWith(`${to}/`)}
              action={
                canAdd && (
                  <Link
                    to={`${to}/new`}
                    aria-label={label}
                    title={label}
                    className="-mr-1 flex size-6 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-panel-active hover:text-ink"
                  >
                    <PlusIcon className="size-3" />
                  </Link>
                )
              }
            />
          );
        })}
      </NavGroup>

      <NavGroup label="Taxonomies">
        {taxonomies.map(({ name, label }) => {
          const to = `/taxonomies/${name}`;
          return <NavItem key={name} to={to} label={label} selected={pathname === to} />;
        })}
      </NavGroup>

      {types && (
        <NavGroup
          label="Content types"
          action={
            canCreateType && (
              <Link
                to="/types/new"
                aria-label="New content type"
                title="New content type"
                className="hover:text-ink"
              >
                <PlusCircleIcon className="size-4" />
              </Link>
            )
          }
        >
          {selectedType === 'new' && <NavItem to="/types/new" label="New block" selected />}
          {sortTypes(types).map((type) => (
            <NavItem
              key={type.name}
              to={`/types/${type.name}`}
              label={type.schema.label || type.name}
              selected={type.name === selectedType}
            >
              {type.entryType !== 'block' && (
                <span className="shrink-0 text-xs font-normal text-ink-muted">built in</span>
              )}
            </NavItem>
          ))}
        </NavGroup>
      )}

      <div className="mt-auto flex flex-col items-start gap-2 text-ink-muted">
        {[
          ...(canRestore ? [['/deleted', 'Deleted pages']] : []),
          ['/media', 'Media'],
          ['/docs', 'Docs'],
        ].map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            className="hover:text-ink hover:underline aria-[current=page]:font-semibold aria-[current=page]:text-ink"
          >
            {label}
          </NavLink>
        ))}
        <button type="button" onClick={onLogout} className="hover:text-ink hover:underline">
          Log out
        </button>
      </div>
    </nav>
  );
}

// editor/src/components/PageDepartment.jsx
// The name, menu and footer that the pages of a department share. They are fields
// of its main page (`department...`), because all departments have the same layout.

import { Link } from 'react-router-dom';
import { BooleanField } from '@/components/fields/BooleanField';

const linkClass = 'underline underline-offset-2 hover:text-ink-muted';

/**
 * DepartmentSettings - in a page's settings: whose name and menu it shows.
 *
 * @param {Object}   page
 * @param {Object}   department - From usePageSidebar
 * @param {Function} [onChange] - (fields) => void; omit for roles that can't edit
 * @param {Function} [onOpen]   - Click handler for the link to its own details
 */
export function DepartmentSettings({ page, department, onChange, onOpen }) {
  const { page: owner, name, items, byLayout } = department;
  const own = owner.id === page.id;
  return (
    <>
      {/* The page that brings in the layout can't take them from above. */}
      {!(own && byLayout) && (
        <BooleanField
          name="departmentStart"
          schema={{
            label: 'Own name and menu',
            description: `Off shows those of ${own ? 'the page above' : name}. The pages below this one follow it.`,
          }}
          value={!!page.fields?.departmentStart}
          disabled={!onChange}
          onChange={(on) => onChange({ departmentStart: on })}
        />
      )}
      <div className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={name}>
            {name}
          </p>
          <p className="text-xs text-ink-muted">
            {own ? 'Name and menu of this page' : `Name and menu from ${owner.title}`},{' '}
            {items === 1 ? '1 menu item' : `${items} menu items`}
          </p>
        </div>
        <Link
          to={`/pages/${owner.id}/department`}
          onClick={own ? onOpen : undefined}
          aria-label={`Edit the name and menu of ${name}`}
          className={linkClass}
        >
          Edit
        </Link>
      </div>
    </>
  );
}

/**
 * DepartmentHeader - the top of the screen with a department's details, in place
 * of the page's title, URL and layout.
 *
 * @param {Object}   page
 * @param {Object}   [sidebar] - From usePageSidebar, once loaded
 * @param {Function} [onBack]  - Click handler for the link to the page
 */
export function DepartmentHeader({ page, sidebar, onBack }) {
  const hidden = sidebar && sidebar.department?.page.id !== page.id;
  return (
    <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
      <h1 className="truncate border-b border-transparent text-[32px] leading-10 font-medium">
        {page.fields?.title || 'Untitled'} department details
      </h1>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4.5 gap-y-1.5">
        <Link to={`/pages/${page.id}`} onClick={onBack} className={linkClass}>
          Back to main content
        </Link>
        <p className="text-ink-muted">
          {hidden
            ? 'Not shown now. Turn on "Own name and menu" in the page settings to use them.'
            : `Shown on ${page.path} and the pages below it that follow it`}
        </p>
      </div>
    </div>
  );
}

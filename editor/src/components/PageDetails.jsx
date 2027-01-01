// editor/src/components/PageDetails.jsx

import { Link } from 'react-router-dom';
import { BooleanField } from '@/components/fields/BooleanField';
import { ReferenceField } from '@/components/fields/ReferenceField';
import { ChevronDown } from '@/components/icons';
import { DepartmentSettings } from '@/components/PageDepartment';
import { ListedInNavigation, StartNavigation } from '@/components/NavigationSettings';
import { SidebarDot, SidebarSettings } from '@/components/PageSidebar';
import PageUrl from '@/components/PageUrl';
import Popover from '@/components/Popover';
import TextSetting from '@/components/TextSetting';
import { navigationState } from '@/utils/navigation';

/**
 * PageDetails - the line under a page's title: its URL, and "Page settings" with
 * its layout, its description, its sidebar, whether its title and breadcrumbs show, and its place in
 * the section navigation. What the layout puts above and below the page is shared
 * between pages, so it is edited on the layout.
 *
 * @param {Object}   page
 * @param {Object[]} above          - The pages above it, top first
 * @param {Object}   byId           - Content types keyed by id
 * @param {Object}   [sidebar]      - From usePageSidebar, once loaded
 * @param {string}   [sidebarError]
 * @param {number}   pagesBelow     - See PageUrl
 * @param {Function} [onSlugChange] - See PageUrl
 * @param {Function} [onChange]     - (fields) => void; omit for roles that can't edit
 * @param {Function} [onOpenSidebar] - See SidebarSettings
 * @param {Function} [onOpenDepartment] - The same for DepartmentSettings
 */
export default function PageDetails({
  page,
  above,
  byId,
  sidebar,
  sidebarError,
  pagesBelow,
  onSlugChange,
  onChange,
  onOpenSidebar,
  onOpenDepartment,
}) {
  const layout = sidebar?.layout;
  // Stories and people are in no navigation, and have nothing below them.
  const inTree = !page.collection;
  // Stories and people always show their title. The home page never has breadcrumbs,
  // because nothing is above it.
  const hasTitleSwitch = typeof sidebar?.showTitle === 'boolean';
  const hasBreadcrumbsSwitch = typeof sidebar?.breadcrumbs === 'boolean';
  const { section, hiddenBy, listed } = inTree ? navigationState(page, above) : {};

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-4.5 gap-y-1.5">
      <PageUrl page={page} pagesBelow={pagesBelow} onSlugChange={onSlugChange} />

      <Popover
        trigger={
          <>
            Page settings
            {page.unpublished_sidebar && <SidebarDot page={page} />}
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
                placeholder: inheritedLayout(sidebar?.inherited),
                description: page.fields?.layout ? undefined : layoutSource(sidebar?.inherited),
              }}
              value={page.fields?.layout || ''}
              onChange={(layoutId) => onChange?.({ layout: layoutId })}
            />

            {sidebarError && (
              <p className="text-danger-ink">Could not load the layout: {sidebarError}</p>
            )}
            {sidebar && !layout && (
              <p className="text-ink-muted">No layout is set as the default.</p>
            )}
            {/* Stories and people have it among their details. */}
            {inTree && (
              <TextSetting
                name="summary"
                schema={{
                  label: 'Description',
                  description: "For search engines and shared links. It doesn't show on the page.",
                  maxLength: 300,
                }}
                value={page.fields?.summary}
                onChange={onChange && ((summary) => onChange({ summary }))}
              />
            )}
            {sidebar && (
              <Group>
                <SidebarSettings
                  page={page}
                  sidebar={sidebar}
                  byId={byId}
                  onChange={onChange && ((sidebarType) => onChange({ sidebarType }))}
                  onOpen={onOpenSidebar}
                >
                  {/* A page can start one for the pages below without showing it. */}
                  {inTree && (sidebar.type === 'menu' || page.fields?.sectionMenu) && (
                    <StartNavigation page={page} section={section} onChange={onChange} />
                  )}
                </SidebarSettings>
              </Group>
            )}
            {(hasTitleSwitch || hasBreadcrumbsSwitch) && (
              <Group>
                {hasTitleSwitch && (
                  <BooleanField
                    name="showTitle"
                    schema={{
                      label: 'Show title',
                      description: 'The title above, as the headline at the top of the page.',
                    }}
                    value={page.fields?.showTitle ?? sidebar.showTitle}
                    disabled={!onChange}
                    onChange={(showTitle) => onChange({ showTitle })}
                  />
                )}
                {hasBreadcrumbsSwitch && (
                  <BooleanField
                    name="breadcrumbs"
                    schema={{
                      label: 'Show breadcrumbs',
                      description: 'Links to the pages above this one, at the top of the page.',
                    }}
                    value={page.fields?.breadcrumbs ?? sidebar.breadcrumbs}
                    disabled={!onChange}
                    onChange={(breadcrumbs) => onChange({ breadcrumbs })}
                  />
                )}
              </Group>
            )}
            {sidebar?.department && (
              <Group>
                <DepartmentSettings
                  page={page}
                  department={sidebar.department}
                  onChange={onChange}
                  onOpen={onOpenDepartment}
                />
              </Group>
            )}
            {section && (
              <Group>
                <ListedInNavigation
                  page={page}
                  section={section}
                  hiddenBy={hiddenBy}
                  onChange={onChange}
                />
              </Group>
            )}
            {layout && (
              <Group>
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
                  <p className="text-xs text-ink-muted">
                    {layout.hasBlocks
                      ? `What is above and below comes from the ${layout.name} layout.`
                      : 'This layout adds no blocks around the page.'}
                  </p>
                </div>
              </Group>
            )}
          </>
        )}
      </Popover>
      {section && !listed && <span className="text-ink-muted">Not in navigation</span>}
      {sidebar?.banner && (
        <span className="text-ink-muted">
          Banner from{' '}
          <Link
            to={`/pages/${sidebar.banner.id}`}
            className="underline underline-offset-2 hover:text-ink"
          >
            {sidebar.banner.title}
          </Link>
        </span>
      )}
    </div>
  );
}

/** What a page without a layout of its own has: "Default layout (Main)". */
function inheritedLayout(inherited) {
  const name = inherited?.layout ? ` (${inherited.layout})` : '';
  return `${inherited?.from ? 'Same as the page above' : 'Default layout'}${name}`;
}

function layoutSource(inherited) {
  if (!inherited?.from) return undefined;
  const { from, levels } = inherited;
  return `Comes from ${from.title}${levels > 1 ? `, ${levels} levels up` : ''}.`;
}

/** Settings that belong together, with a line across the panel above them. */
function Group({ children }) {
  return (
    <div className="-mx-5 flex flex-col gap-5 border-t border-line px-5 pt-5">{children}</div>
  );
}

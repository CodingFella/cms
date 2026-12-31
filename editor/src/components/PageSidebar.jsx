// editor/src/components/PageSidebar.jsx

import { useId } from 'react';
import { Link } from 'react-router-dom';
import { BooleanField } from '@/components/fields/BooleanField';
import { treeUrl } from '@/hooks/usePageTree';
import { getDisplayTitle } from '@/utils/displayTitle';

const linkClass = 'underline underline-offset-2 hover:text-ink-muted';

/** The names of blocks, such as "Related Links, Hours". */
const blockNames = (blocks, byId) =>
  blocks
    .map(({ content_type_id: typeId, fields }) => {
      const schema = byId[typeId]?.schema;
      return getDisplayTitle(schema, fields) || schema?.label || 'Block';
    })
    .join(', ');

/** A dot that says the sidebar has changes that aren't live yet. */
export function SidebarDot({ page }) {
  const hasErrors = !!page.error_counts?.sidebar;
  const label = hasErrors ? 'Sidebar has errors' : 'Sidebar has unpublished changes';
  return (
    <span
      className={`size-1.5 shrink-0 rounded-full ${hasErrors ? 'bg-danger' : 'bg-warning'}`}
      role="img"
      aria-label={label}
      title={label}
    />
  );
}

const box = 'rounded-[1px] bg-panel-active';
const ownBox = 'flex-1 rounded-[1px] border border-dashed border-ink-faint';
const CHOICES = [
  {
    type: 'menu',
    label: 'Section navigation',
    picture: (
      <>
        <span className={`flex-1 ${box}`} />
        <span className="flex w-6.5 flex-col gap-0.75">
          <span className="h-0.5 bg-ink-muted" />
          <span className="ml-1 h-0.5 bg-ink-muted" />
          <span className="ml-1 h-0.5 bg-ink-muted" />
          <span className={ownBox} />
        </span>
      </>
    ),
  },
  {
    type: 'content',
    label: 'Own content only',
    picture: (
      <>
        <span className={`flex-1 ${box}`} />
        <span className="flex w-6.5">
          <span className={ownBox} />
        </span>
      </>
    ),
  },
  { type: 'none', label: 'No sidebar', picture: <span className={`flex-1 ${box}`} /> },
];

/**
 * SidebarSettings - in a page's settings: which sidebar it has, and what is
 * in it.
 *
 * @param {Object}   page
 * @param {Object}   sidebar    - From usePageSidebar
 * @param {Object}   byId       - Content types keyed by id
 * @param {Function} [onChange] - (sidebarType) => void, '' for the layout's
 *   default; omit for roles that can't edit
 * @param {Function} [onOpen]   - Click handler for the link to its own content
 * @param {ReactNode} [children] - Shown between the choice and what is in it
 */
export function SidebarSettings({ page, sidebar, byId, onChange, onOpen, children }) {
  const { type, layout, parent, menu, parts } = sidebar;
  const name = useId();
  const chosen = page.fields?.sidebarType;
  const inherits = !!parent && (chosen || layout?.sidebarType || 'inherit') === 'inherit';

  return (
    <>
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5">Sidebar</legend>
        {parent && (
          <BooleanField
            name="inheritSidebar"
            schema={{ label: `Same as ${parent.title}` }}
            value={inherits}
            disabled={!onChange}
            // Off starts from what the page shows now.
            onChange={(on) => onChange(on ? 'inherit' : type)}
          />
        )}
        <div className="grid grid-cols-3 gap-2.5">
          {CHOICES.map((choice) => (
            <label
              key={choice.type}
              className="group flex flex-col gap-1.5 text-xs has-checked:font-semibold has-disabled:opacity-50"
            >
              <input
                type="radio"
                name={name}
                checked={type === choice.type}
                disabled={inherits || !onChange}
                onChange={() => onChange(choice.type)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className="flex h-15.5 gap-1.5 rounded-control border border-line-control p-2 group-hover:not-group-has-disabled:border-ink-faint peer-checked:border-ink peer-checked:ring-1 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-sky"
              >
                {choice.picture}
              </span>
              {choice.label}
            </label>
          ))}
        </div>
        {layout && (
          <p className="text-xs text-ink-muted">
            {!chosen && `Set by the ${layout.name} layout.`}
            {chosen && onChange && (
              <button type="button" onClick={() => onChange('')} className={linkClass}>
                Use the default of the {layout.name} layout
              </button>
            )}
          </p>
        )}
      </fieldset>

      {children}

      {type === 'none' ? (
        <p className="text-xs text-ink-muted">
          The page uses the full width.
          {page.fields?.sidebar?.length > 0 && ' Its own sidebar content is kept.'}
        </p>
      ) : (
        <ul className="border-t border-line">
          {type === 'menu' && (
            <SidebarRow
              title="Section navigation"
              note={
                menu
                  ? `Built from the pages in ${menu.label}`
                  : 'None here: no page above starts one'
              }
            />
          )}
          {parts.map(({ page: owner, blocks }) => {
            const own = owner.id === page.id;
            if (!own && !blocks.length) return null;
            return (
              <SidebarRow
                key={owner.id}
                title={blockNames(blocks, byId) || 'Nothing added yet'}
                note={own ? 'On this page' : `From ${owner.title}`}
              >
                {own && page.unpublished_sidebar && <SidebarDot page={page} />}
                <Link
                  to={`${own ? treeUrl(page) : `/pages/${owner.id}`}/sidebar`}
                  onClick={own ? onOpen : undefined}
                  aria-label={own ? 'Edit sidebar' : `Edit sidebar of ${owner.title}`}
                  className={linkClass}
                >
                  Edit
                </Link>
              </SidebarRow>
            );
          })}
        </ul>
      )}
    </>
  );
}

function SidebarRow({ title, note, children }) {
  return (
    <li className="flex min-h-11 items-center gap-2.5 border-b border-line py-1.5">
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold" title={title}>
          {title}
        </p>
        <p className="text-xs text-ink-muted">{note}</p>
      </div>
      {children}
    </li>
  );
}

/**
 * SidebarHeader - the top of a sidebar's own screen, in place of the page's
 * title, URL and layout.
 *
 * @param {Object}   page
 * @param {boolean}  hidden     - The page shows no sidebar
 * @param {number}   pagesBelow
 * @param {Function} [onBack]   - Click handler for the link to the page
 */
export function SidebarHeader({ page, hidden, pagesBelow, onBack }) {
  return (
    <div className="shrink-0 border-b border-line px-(--gutter) pt-1 pb-4">
      <h1 className="truncate border-b border-transparent text-[32px] leading-10 font-medium">
        {page.fields?.title || 'Untitled'} sidebar
      </h1>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4.5 gap-y-1.5">
        <Link to={treeUrl(page)} onClick={onBack} className={linkClass}>
          Back to main content
        </Link>
        <p className="text-ink-muted">
          {hidden
            ? 'This page shows no sidebar. The content is kept for when its page settings turn one on.'
            : `Shown on ${page.path}${pagesBelow > 0 ? ' and pages below it that use the same sidebar' : ''}`}
        </p>
      </div>
    </div>
  );
}

/**
 * SidebarFixedParts - on a sidebar's own screen, what shows above the page's own
 * content and is changed elsewhere: the section navigation and what it inherits.
 *
 * @param {Object} page
 * @param {Object} sidebar - From usePageSidebar
 * @param {Object} byId    - Content types keyed by id
 */
export function SidebarFixedParts({ page, sidebar, byId }) {
  const { type, menu, parts } = sidebar;
  const inherited = parts.filter(({ page: owner, blocks }) => owner.id !== page.id && blocks.length);

  return (
    <>
      {type === 'menu' && menu && (
        <section aria-label="Section navigation" className="rounded bg-panel px-5 pt-3.5 pb-4.5">
          <p className="mb-2.5 text-xs text-ink-muted">
            Section navigation, built from the page tree
          </p>
          <p className="mb-1 font-semibold">{menu.label}</p>
          <MenuItems items={menu.items} />
        </section>
      )}
      {inherited.map(({ page: owner, blocks }) => (
        <section
          key={owner.id}
          aria-label={`From ${owner.title}`}
          className="flex items-center gap-4 rounded bg-panel px-5 py-3.5"
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs text-ink-muted">From {owner.title}</p>
            <p className="truncate font-semibold">{blockNames(blocks, byId)}</p>
          </div>
          <Link to={`/pages/${owner.id}/sidebar`} className={linkClass}>
            Edit on {owner.title}
          </Link>
        </section>
      ))}
    </>
  );
}

function MenuItems({ items }) {
  return (
    <ul>
      {items.map(({ id, label, current, items: below }) => (
        <li key={id}>
          <p className={`py-0.5 ${current ? 'font-semibold' : ''}`}>{label}</p>
          {below?.length > 0 && (
            <div className="border-l border-line-strong pl-3.5">
              <MenuItems items={below} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

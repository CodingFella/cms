// editor/src/pages/DeletedSection.jsx

import { Navigate, useNavigate, useOutletContext } from 'react-router-dom';
import Button from '@/components/Button';
import { LinkIcon } from '@/components/icons';
import Breadcrumb from '@/components/nav/Breadcrumb';
import { useAuth } from '@/contexts/AuthContext';
import { useDeletedPages } from '@/hooks/useDeletedPages';
import { treeUrl } from '@/hooks/usePageTree';
import { APPROVER_ROLES } from '@/utils/roles';
import { formatTimeAgo } from '@/utils/time';

const andBelow = ({ pages_below: n }) =>
  n > 0 ? ` and the ${n === 1 ? 'page' : `${n} pages`} below it` : '';

/** DeletedSection - deleted pages and links, for the roles that can restore them. */
export default function DeletedSection() {
  const { user } = useAuth();
  if (!APPROVER_ROLES.includes(user?.role)) return <Navigate to="/pages" replace />;
  return <DeletedPages />;
}

function DeletedPages() {
  const { refreshPages } = useOutletContext();
  const navigate = useNavigate();
  const { items, error, restoring, restore } = useDeletedPages();

  async function handleRestore(item) {
    // One line, so window.confirm is enough. A draft shows nobody anything.
    const question = `Restore "${item.title}"${andBelow(item)}? Visitors will see what was published again right away.`;
    if (item.live && !window.confirm(question)) return;
    const entry = await restore(item.id);
    if (!entry) return;
    await refreshPages();
    navigate(treeUrl(entry));
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]">
      <Breadcrumb items={[{ label: 'Deleted pages' }]} />
      <div className="shrink-0 border-b border-line px-(--gutter) pb-5 pt-1">
        <h1 className="text-[32px] font-medium leading-10">Deleted pages</h1>
        <p className="mt-1.5 text-ink-muted">
          A restored page goes back to where it was, with its content and the pages deleted along with it.
        </p>
      </div>
      <div className="px-(--gutter) py-7.5">
        {error && (
          <p role="alert" className="mb-5 text-danger-ink">
            {error}
          </p>
        )}
        {!items && !error && <p className="text-ink-muted">Loading...</p>}
        {items?.length === 0 && <p className="text-ink-muted">No pages have been deleted.</p>}
        {items?.length > 0 && (
          <ul className="border-t border-line">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-line py-3.75">
                <div className="min-w-60 flex-1">
                  <p className="flex items-center gap-2">
                    <span className="truncate font-semibold">{item.title}</span>
                    {item.entry_type === 'link' && (
                      <span role="img" aria-label="Link" title="Link" className="shrink-0 text-ink-faint">
                        <LinkIcon className="h-2.5 w-3" />
                      </span>
                    )}
                    {item.pages_below > 0 && (
                      <span className="shrink-0 text-ink-muted">
                        and {item.pages_below} {item.pages_below === 1 ? 'page' : 'pages'} below
                      </span>
                    )}
                  </p>
                  <p className="truncate text-ink-muted" title={item.url}>
                    {item.url}
                  </p>
                </div>
                <span className="shrink-0 text-ink-muted" title={new Date(item.deleted_at).toLocaleString()}>
                  Deleted {formatTimeAgo(item.deleted_at)}
                </span>
                <div className="ml-auto flex w-52 shrink-0 justify-end">
                  {item.restore_first ? (
                    <span className="truncate" title={item.restore_first}>
                      Restore "{item.restore_first}" first
                    </span>
                  ) : (
                    <Button
                      variant="secondary"
                      aria-label={`Restore ${item.title}`}
                      disabled={!!restoring}
                      onClick={() => handleRestore(item)}
                    >
                      {restoring === item.id ? 'Restoring...' : 'Restore'}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

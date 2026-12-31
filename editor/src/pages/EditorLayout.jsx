// editor/src/pages/EditorLayout.jsx

import { useCallback, useState } from 'react';
import { Outlet, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { APPROVER_ROLES } from '@/utils/roles';
import { usePageTree } from '@/hooks/usePageTree';
import { useLayoutList } from '@/hooks/useLayoutList';
import { useCreateLayout } from '@/hooks/useCreateLayout';
import { useTypeList } from '@/hooks/useTypeList';
import { useTaxonomies } from '@/hooks/useTaxonomies';
import { usePreviewPanel } from '@/hooks/usePreviewPanel';
import Sidebar from '@/components/Sidebar';
import { MenuIcon } from '@/components/icons';

// Mirrors TYPE_EDITOR_ROLES in server/src/api/types.js.
const TYPE_ROLES = ['admin', 'developer'];

// A page or link that isn't created yet (see NewEntry).
const NEW_ENTRY = { kind: 'page', title: '' };

/**
 * EditorLayout - the signed-in shell. Owns the page tree, layout and type lists:
 * the sidebar shows them, and the open entry refreshes them through the outlet
 * context after a save, approve or delete.
 */
export default function EditorLayout() {
  const [navOpen, setNavOpen] = useState(true);
  const preview = usePreviewPanel();
  const { id, name } = useParams();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  // Held here because the page tree shows it while it is typed.
  const [draft, setDraft] = useState(NEW_ENTRY);
  const changeNewEntry = useCallback(
    (changes) => setDraft((prev) => (changes ? { ...prev, ...changes } : NEW_ENTRY)),
    [],
  );
  const parentId = params.get('parent');
  const newEntry =
    pathname === '/pages/new'
      ? { ...draft, kind: parentId ? draft.kind : 'page', parentId }
      : undefined;
  const { user, logout } = useAuth();
  const {
    roots,
    pageMap,
    refresh: refreshPages,
    reorder: reorderPages,
    orderCount,
  } = usePageTree();
  const { layouts, refresh: refreshLayouts } = useLayoutList();
  // The errors that show on the open page, which may be more or less than were saved.
  const [openErrors, setOpenErrors] = useState(null); // { id, counts }
  const typeList = useTypeList();
  const taxonomies = useTaxonomies();
  const canSeeTypes = TYPE_ROLES.includes(user?.role);
  const isApprover = APPROVER_ROLES.includes(user?.role);
  const createLayout = useCreateLayout(refreshLayouts);

  return (
    <div className="relative flex h-screen">
      {/* Sits in the sidebar when open and in the page gutter when closed. */}
      <button
        type="button"
        onClick={() => setNavOpen((open) => !open)}
        aria-label={navOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={navOpen}
        className="absolute left-3 top-3 z-20 flex size-8 items-center justify-center"
      >
        <MenuIcon className="h-3 w-4" />
      </button>

      {navOpen && (
        <Sidebar
          pages={roots}
          pageMap={pageMap}
          newEntry={newEntry}
          canAdd={user?.role !== 'viewer'}
          onReorderPages={isApprover ? reorderPages : undefined}
          canRestore={isApprover}
          layouts={layouts}
          selectedId={id}
          openErrors={openErrors}
          collections={typeList.types.filter(({ schema }) => schema.collection)}
          taxonomies={taxonomies}
          types={canSeeTypes ? typeList.types : undefined}
          selectedType={pathname === '/types/new' ? 'new' : name}
          canCreateType={typeList.editable}
          onCreateLayout={createLayout}
          onLogout={logout}
        />
      )}

      <main
        data-nav={navOpen ? 'open' : 'closed'}
        className="group/shell flex min-w-0 flex-1 flex-col"
      >
        <Outlet
          context={{
            pageMap,
            refreshPages,
            newEntry,
            changeNewEntry,
            reorderPages,
            orderCount,
            refreshLayouts,
            setOpenErrors,
            preview,
            typeList,
            canSeeTypes,
          }}
        />
      </main>
    </div>
  );
}

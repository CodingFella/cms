// editor/src/pages/EditorLayout.jsx

import { useState } from 'react';
import { Outlet, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePageTree } from '@/hooks/usePageTree';
import { useLayoutList } from '@/hooks/useLayoutList';
import { useCreateLayout } from '@/hooks/useCreateLayout';
import { usePreviewPanel } from '@/hooks/usePreviewPanel';
import Sidebar from '@/components/Sidebar';
import { MenuIcon } from '@/components/icons';

/**
 * EditorLayout - the signed-in shell. Owns the page tree and layout list: the
 * sidebar shows them, and the open entry refreshes them through the outlet
 * context after a save, approve or delete.
 */
export default function EditorLayout() {
  const [navOpen, setNavOpen] = useState(true);
  const preview = usePreviewPanel();
  const { id } = useParams();
  const { logout } = useAuth();
  const { roots, pageMap, refresh: refreshPages } = usePageTree();
  const { layouts, refresh: refreshLayouts } = useLayoutList();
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
          layouts={layouts}
          selectedId={id}
          onCreateLayout={createLayout}
          onLogout={logout}
        />
      )}

      <main
        data-nav={navOpen ? 'open' : 'closed'}
        className="group/shell flex min-w-0 flex-1 flex-col"
      >
        <Outlet context={{ pageMap, refreshPages, refreshLayouts, preview }} />
      </main>
    </div>
  );
}

// editor/src/pages/EditorLayout.jsx

import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from '@/components/Sidebar';

export default function EditorLayout() {
  const [pagesCollapsed, setPagesCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const onPages = location.pathname.startsWith('/pages');

  // On a pages route the icon toggles the tree; elsewhere it returns to pages.
  function handlePagesClick() {
    if (onPages) setPagesCollapsed((prev) => !prev);
    else navigate('/pages');
  }

  return (
    <div className="flex h-screen font-[Inter,sans-serif]">
      <Sidebar
        isPagesActive={onPages && !pagesCollapsed}
        onPagesToggle={handlePagesClick}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Outlet context={{ pagesCollapsed }} />
      </div>
    </div>
  );
}
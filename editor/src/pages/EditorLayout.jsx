// editor/src/pages/EditorLayout.jsx

import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '@/components/Sidebar';

export default function EditorLayout() {
  const [pagesCollapsed, setPagesCollapsed] = useState(false);

  return (
    <div className="flex h-screen font-[Inter,sans-serif]">
      <Sidebar
        isPagesActive={!pagesCollapsed}
        onPagesToggle={() => setPagesCollapsed((prev) => !prev)}
      />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Outlet context={{ pagesCollapsed }} />
      </div>
    </div>
  );
}
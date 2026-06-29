// editor/src/components/Sidebar.jsx

import { NavLink } from 'react-router-dom';
import { FolderIcon, LayoutIcon } from '@/components/icons';

export default function Sidebar({ onPagesToggle, isPagesActive }) {
  return (
    <nav className="w-16 shrink-0 border-r border-gray-300 flex flex-col items-center pt-4 gap-4">
      <button
        onClick={onPagesToggle}
        title="Pages"
        className={`w-10 h-10 flex items-center justify-center rounded cursor-pointer
          ${isPagesActive ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
      >
        <FolderIcon className="w-5 h-5 text-gray-700" />
      </button>

      <NavLink
        to="/layouts"
        title="Layouts"
        className={({ isActive }) =>
          `w-10 h-10 flex items-center justify-center rounded
          ${isActive ? 'bg-gray-200' : 'hover:bg-gray-100'}`
        }
      >
        <LayoutIcon className="w-5 h-5 text-gray-700" />
      </NavLink>
    </nav>
  );
}
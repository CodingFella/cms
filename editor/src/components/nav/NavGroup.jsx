// editor/src/components/nav/NavGroup.jsx

import { useState } from 'react';
import { ChevronDown } from '@/components/icons';

/**
 * NavGroup - a labelled, collapsible section of the sidebar.
 *
 * @param {string}    label
 * @param {ReactNode} [action] - Button shown beside the label
 */
export default function NavGroup({ label, action, children }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="mb-5">
      <div className="mb-1.25 flex items-center gap-2 text-ink-muted">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex flex-1 items-center gap-2 hover:text-ink"
        >
          {label}
          <ChevronDown className={`h-1.5 w-2.5 transition-transform ${open ? '' : '-rotate-90'}`} />
        </button>
        {action}
      </div>
      {open && children}
    </div>
  );
}

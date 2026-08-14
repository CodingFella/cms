// editor/src/components/EntryHeader.jsx

import { useState } from 'react';
import StatusBadge from '@/components/StatusBadge';
import { TrashIcon, MoreIcon } from '@/components/icons';

/**
 * EntryHeader — editable title, status, and an actions menu. Generic over pages
 * and layouts; the domain-specific bits are passed in.
 *
 * Props: entry, titleField ('title'|'name'), placeholder, onSaveFields(partial),
 * onDelete (optional, hides trash when absent), and three optional render slots —
 * badge (next to status), menu (inside the "…" menu), subline (below the title).
 */
export default function EntryHeader({
  entry,
  titleField,
  placeholder,
  onSaveFields,
  onDelete,
  badge,
  menu,
  subline,
}) {
  const [title, setTitle] = useState(entry.fields?.[titleField] || '');
  const [menuOpen, setMenuOpen] = useState(false);

  // Re-sync if the entry changes (e.g. after save or navigation). React's
  // "adjust state during render" pattern — no effect needed, and no extra
  // render showing the previous title. Same pattern as EntryCard.
  const [shown, setShown] = useState({ entry, titleField });
  if (shown.entry !== entry || shown.titleField !== titleField) {
    setShown({ entry, titleField });
    setTitle(entry.fields?.[titleField] || '');
  }

  function commitTitle() {
    const trimmed = title.trim();
    if (trimmed && trimmed !== entry.fields?.[titleField]) {
      onSaveFields({ [titleField]: trimmed });
    } else if (!trimmed) {
      // Don't allow an empty title — revert to the saved value
      setTitle(entry.fields?.[titleField] || '');
    }
  }

  function handleTitleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.target.blur(); // triggers commitTitle via onBlur
    }
    if (e.key === 'Escape') {
      setTitle(entry.fields?.[titleField] || '');
      e.target.blur();
    }
  }

  return (
    <div className="px-8 py-6">
      <div className="flex items-center gap-4">
        {/* Editable title */}
        <div className="flex items-center flex-1 min-w-0 gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={handleTitleKeyDown}
            placeholder={placeholder}
            aria-label="Title"
            className="font-medium leading-[1.1] bg-transparent outline-none border-b border-transparent focus:border-gray-300 flex-1 min-w-0 placeholder:text-gray-300"
            style={{ fontSize: 36 }}
          />
          <StatusBadge entry={entry} size="lg" />
          {badge}
        </div>

        {/* Actions */}
        <div className="relative flex items-center gap-2 shrink-0 text-gray-600">
          {onDelete && (
            <button
              onClick={onDelete}
              className="group w-8 h-8 rounded-full cursor-pointer hover:bg-brand-red/10"
              aria-label="Delete"
            >
              <TrashIcon className="w-5 h-5 mx-auto my-auto group-hover:text-brand-red" />
            </button>
          )}

          {menu && (
            <>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="group w-8 h-8 rounded-full cursor-pointer hover:bg-gray-200"
                aria-label="More options"
                aria-expanded={menuOpen}
              >
                <MoreIcon className="w-5 h-1.5 mx-auto my-auto group-hover:text-gray-900" />
              </button>

              {menuOpen && (
                <>
                  {/* Click-outside backdrop */}
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-10 z-20 w-64 bg-white border border-gray-200 rounded-lg shadow-lg p-4">
                    {menu}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {subline}
    </div>
  );
}

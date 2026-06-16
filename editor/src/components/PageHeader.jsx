// editor/src/components/PageHeader.jsx

import { useState, useEffect } from 'react';
import StatusBadge from '@/components/StatusBadge';
import { TrashIcon, MoreIcon } from '@/components/icons';
import { getDisplayStatus } from '@/utils/status';
import { ReferenceField } from '@/components/fields/ReferenceField';

// Public site origin. Empty in production (same origin); set via VITE_PUBLIC_URL in dev.
const PUBLIC_BASE = import.meta.env.VITE_PUBLIC_URL || '';

/**
 * PageHeader — editable title, status, live URL, and an actions menu.
 *
 * The title is edited inline on the large heading. The layout selector lives
 * in the "..." menu. Both persist through onSaveFields.
 *
 * @param {Object}   entry        - The page entry
 * @param {Function} onSaveFields - (partialFields) => void, merges + saves
 * @param {Function} onDelete     - Delete handler (omit to hide trash)
 */
export default function PageHeader({ entry, onSaveFields, onDelete }) {
  const [title, setTitle] = useState(entry.fields?.title || '');
  const [menuOpen, setMenuOpen] = useState(false);

  // Re-sync title if the page changes (e.g. after save or navigation)
  useEffect(() => {
    setTitle(entry.fields?.title || '');
  }, [entry]);

  const letter = getDisplayStatus(entry).letter;
  const hasLive = letter === 'P' || letter === 'M';

  function commitTitle() {
    const trimmed = title.trim();
    if (trimmed && trimmed !== entry.fields?.title) {
      onSaveFields({ title: trimmed });
    } else if (!trimmed) {
      // Don't allow an empty title — revert to the saved value
      setTitle(entry.fields?.title || '');
    }
  }

  function handleTitleKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.target.blur(); // triggers commitTitle via onBlur
    }
    if (e.key === 'Escape') {
      setTitle(entry.fields?.title || '');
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
            placeholder="Untitled"
            aria-label="Page title"
            className="font-medium leading-[1.1] bg-transparent outline-none border-b border-transparent focus:border-gray-300 flex-1 min-w-0 placeholder:text-gray-300"
            style={{ fontSize: 36 }}
          />
          <StatusBadge entry={entry} size="lg" />
        </div>

        {/* Actions */}
        <div className="relative flex items-center gap-2 shrink-0 text-gray-600">
          {onDelete && (
            <button
              onClick={onDelete}
              className="group w-8 h-8 rounded-full cursor-pointer hover:bg-brand-red/10"
              aria-label="Delete page"
            >
              <TrashIcon className="w-5 h-5 mx-auto my-auto group-hover:text-brand-red" />
            </button>
          )}

          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="group w-8 h-8 rounded-full cursor-pointer hover:bg-gray-200"
            aria-label="More options"
            aria-expanded={menuOpen}
          >
            <MoreIcon className="w-5 h-1.5 mx-auto my-auto group-hover:text-gray-900" />
          </button>

          {/* More menu */}
          {menuOpen && (
            <>
              {/* Click-outside backdrop */}
              <div
                className="fixed inset-0 z-10"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-10 z-20 w-64 bg-white border border-gray-200 rounded-lg shadow-lg p-4">
                <ReferenceField
                  name="layout"
                  schema={{ type: 'reference', to: 'layout', label: 'Layout' }}
                  value={entry.fields?.layout || ''}
                  onChange={(layoutId) => onSaveFields({ layout: layoutId })}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Live URL */}
      {hasLive ? (
        <a
          href={`${PUBLIC_BASE}${entry.path}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-bronco-red hover:underline"
        >
          {entry.path}
        </a>
      ) : (
        <p className="text-sm text-gray-400" title="Not published yet">
          {entry.path}
        </p>
      )}
    </div>
  );
}
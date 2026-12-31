// editor/src/components/types/FieldTypeMenu.jsx

import { useEffect, useRef, useState } from 'react';
import AddButton from '@/components/AddButton';
import { FIELD_TYPES } from './fieldTypes';

// Mirrors the server's schemaRules.js.
const NOT_IN_LISTS = ['list', 'terms', 'table'];

/**
 * FieldTypeMenu - the "Add field" button and the types it offers.
 *
 * @param {boolean}  [nested] - Inside a list, which can't hold every type
 * @param {Function} onPick   - (type) => void
 */
export default function FieldTypeMenu({ nested = false, onPick }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  // The menu opens below the last field, often past the bottom of the screen.
  useEffect(() => {
    if (!open) return;
    menuRef.current.scrollIntoView?.({ block: 'nearest' });
    menuRef.current.querySelector('button').focus({ preventScroll: true });
  }, [open]);

  return (
    <div className="relative mt-3" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <AddButton onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Add field
      </AddButton>
      {open && (
        <>
          {/* Click-outside backdrop */}
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            ref={menuRef}
            className="absolute left-0 top-9 z-20 mb-7.5 grid w-140 max-w-full scroll-mb-7.5 rounded border border-line bg-white p-1.25 shadow-lg sm:grid-cols-2"
          >
            {Object.entries(FIELD_TYPES)
              .filter(([type]) => !nested || !NOT_IN_LISTS.includes(type))
              .map(([type, { name, hint }]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onPick(type);
                  }}
                  className="self-start rounded-control px-2.5 py-1.5 text-left hover:bg-panel"
                >
                  <span className="block font-semibold">{name}</span>
                  <span className="block text-xs text-ink-muted">{hint}</span>
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

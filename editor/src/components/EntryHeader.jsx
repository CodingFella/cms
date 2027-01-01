// editor/src/components/EntryHeader.jsx

import { useState } from 'react';
import { titleInputClass } from '@/components/fields/styles';

/**
 * EntryHeader - the editable title. Generic over pages and layouts.
 *
 * Props: entry, titleField ('title'|'name'), placeholder, onSaveFields(partial),
 * readOnly (optional, for a title that comes from elsewhere), children (optional, shown under the title).
 */
export default function EntryHeader({ entry, titleField, placeholder, onSaveFields, readOnly, children }) {
  const [title, setTitle] = useState(entry.fields?.[titleField] || '');

  // Re-sync if the entry changes (e.g. after save or navigation). React's
  // "adjust state during render" pattern - no effect needed, and no extra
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
    } else {
      // Nothing to save. An empty title isn't allowed, so show the saved one.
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
    }
  }

  return (
    <div
      className={`shrink-0 border-b border-line px-(--gutter) pt-1 ${children ? 'pb-4' : 'pb-5'}`}
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commitTitle}
        readOnly={readOnly}
        onKeyDown={handleTitleKeyDown}
        placeholder={placeholder}
        aria-label="Title"
        className={titleInputClass}
      />
      {children}
    </div>
  );
}

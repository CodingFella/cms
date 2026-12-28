// editor/src/components/EntryHeader.jsx

import { useState } from 'react';

/**
 * EntryHeader - the editable title. Generic over pages and layouts.
 *
 * Props: entry, titleField ('title'|'name'), placeholder, onSaveFields(partial).
 */
export default function EntryHeader({ entry, titleField, placeholder, onSaveFields }) {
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
    <div className="shrink-0 border-b border-line px-(--gutter) pb-5 pt-1">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commitTitle}
        onKeyDown={handleTitleKeyDown}
        placeholder={placeholder}
        aria-label="Title"
        className="w-full border-b border-transparent bg-transparent text-[32px] font-medium leading-10 outline-none placeholder:text-ink-faint hover:border-line-control focus:border-ink"
      />
    </div>
  );
}

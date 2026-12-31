// editor/src/hooks/useRecordFields.js

import { useRef, useState } from 'react';

/**
 * The unsaved details of a story or person (RecordFields).
 *
 * @param {Object}   saved       - The fields of the entry
 * @param {Function} saveFields  - async (changes) => void, throws if refused
 * @param {Function} onEdit      - Called on every edit
 * @returns {{ fields, dirty, change, save, unsavedRef }} unsavedRef: for
 *   the preview, which reads it later
 */
export function useRecordFields(saved, saveFields, onEdit) {
  const [unsaved, setUnsaved] = useState({});
  const unsavedRef = useRef(unsaved);
  const fields = { ...saved, ...unsaved };

  function update(next) {
    unsavedRef.current = next;
    setUnsaved(next);
  }

  function change(name, value) {
    update({ ...unsavedRef.current, [name]: value });
    onEdit();
  }

  async function save() {
    const saving = unsavedRef.current;
    if (!Object.keys(saving).length) return;
    try {
      await saveFields(saving);
    } catch (err) {
      // Only what it can't do without even as a draft: the section it is in.
      throw err.fields ? new Error('Some details have errors and were not saved') : err;
    }
    // Keep what was edited further while this was saving.
    update(
      Object.fromEntries(
        Object.entries(unsavedRef.current).filter(([name, value]) => saving[name] !== value),
      ),
    );
  }

  return { fields, dirty: Object.keys(unsaved).length > 0, change, save, unsavedRef };
}

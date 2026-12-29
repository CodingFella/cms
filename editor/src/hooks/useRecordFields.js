// editor/src/hooks/useRecordFields.js

import { useRef, useState } from 'react';
import { dropShiftedErrors } from '@/utils/fieldErrors';

/**
 * The unsaved details of a story or person (RecordFields).
 *
 * @param {Object}   saved       - The fields of the entry
 * @param {Function} saveFields  - async (changes) => void, throws if refused
 * @param {Function} onEdit      - Called on every edit
 * @returns {{ fields, dirty, errors, change, save, unsavedRef }} unsavedRef: for
 *   the preview, which reads it later
 */
export function useRecordFields(saved, saveFields, onEdit) {
  const [unsaved, setUnsaved] = useState({});
  const [errors, setErrors] = useState({});
  const unsavedRef = useRef(unsaved);
  const fields = { ...saved, ...unsaved };

  function update(next) {
    unsavedRef.current = next;
    setUnsaved(next);
  }

  function change(name, value) {
    // Its own message is about the value before.
    setErrors((prev) => ({
      ...dropShiftedErrors(prev, fields, { ...fields, [name]: value }),
      [name]: undefined,
    }));
    update({ ...unsavedRef.current, [name]: value });
    onEdit();
  }

  async function save() {
    const saving = unsavedRef.current;
    if (!Object.keys(saving).length) return;
    try {
      await saveFields(saving);
    } catch (err) {
      setErrors(err.fields || {});
      throw err.fields ? new Error('Some details have errors and were not saved') : err;
    }
    setErrors({});
    // Keep what was edited further while this was saving.
    update(
      Object.fromEntries(
        Object.entries(unsavedRef.current).filter(([name, value]) => saving[name] !== value),
      ),
    );
  }

  return { fields, dirty: Object.keys(unsaved).length > 0, errors, change, save, unsavedRef };
}

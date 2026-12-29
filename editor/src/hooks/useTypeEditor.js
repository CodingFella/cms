// editor/src/hooks/useTypeEditor.js

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import {
  draftFromType,
  emptyDraft,
  errorsById,
  findFieldErrors,
  toPayload,
} from '@/utils/typeDraft';

const NO_ERRORS = { fields: {} };

const flatten = (fields) => fields.flatMap((f) => [f, ...flatten(f.items || [])]);

/**
 * The problems that may still be there: one goes away once the part of the
 * draft it is about has changed since the failed save.
 */
function remainingErrors({ fields, form, ...rest }, failedDraft, draft) {
  const before = new Set(flatten(failedDraft.fields));
  const untouched = new Set(flatten(draft.fields).filter((f) => before.has(f)).map((f) => f.id));
  return {
    ...Object.fromEntries(Object.entries(rest).filter(([key]) => draft[key] === failedDraft[key])),
    form: draft.fields === failedDraft.fields ? form : undefined,
    fields: Object.fromEntries(Object.entries(fields).filter(([id]) => untouched.has(id))),
  };
}

const countErrors = ({ fields, ...rest }) =>
  Object.keys(fields).length + Object.values(rest).filter(Boolean).length;

/**
 * One content type being created or edited: its draft, checks and save.
 *
 * @param {string} [name] - The type to edit; omit to create one
 * @returns {Object} `save` and `confirmImpact` resolve to the saved type, or
 *   null if nothing was saved (a problem, or `impact` needs confirming)
 */
export function useTypeEditor(name) {
  const api = useApi();
  const [type, setType] = useState(null); // as last saved
  const [draft, setDraft] = useState(name ? null : emptyDraft);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  // What the last save found, and the draft it was about. `errors` is
  // { fields: by field id, and label, name, template, ... from the server }
  const [found, setFound] = useState({ errors: NO_ERRORS, draft: null });
  const [impact, setImpact] = useState(null);

  useEffect(() => {
    if (!name) return;
    let cancelled = false;
    api(`/editor/types/${name}`)
      .then(({ data }) => {
        if (cancelled) return;
        setType(data);
        setDraft(draftFromType(data));
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [api, name]);

  const savedPayload = useMemo(
    () => JSON.stringify(toPayload(type ? draftFromType(type) : emptyDraft())),
    [type],
  );
  const dirty = !!draft && JSON.stringify(toPayload(draft)) !== savedPayload;

  /** Merge changes into the draft; takes an object or (draft) => object. */
  const update = useCallback((changes) => {
    setDraft((prev) => ({
      ...prev,
      ...(typeof changes === 'function' ? changes(prev) : changes),
    }));
  }, []);

  function fail(err) {
    const messages = err.fields || {};
    setFound({
      errors: { ...messages, form: messages.fields, fields: errorsById(draft.fields, messages) },
      draft,
    });
    setSaveError(err.message);
  }

  async function commit() {
    setImpact(null);
    setSaving(true);
    try {
      const { data } = await api(name ? `/editor/types/${name}` : '/editor/types', {
        method: name ? 'PUT' : 'POST',
        body: { ...toPayload(draft), version: type?.version },
      });
      setType(data);
      setDraft(draftFromType(data));
      return data;
    } catch (err) {
      fail(err);
      return null;
    } finally {
      setSaving(false);
    }
  }

  /** Save, or first show what the change does to existing content. */
  async function save() {
    setSaveError(null);
    setFound({ errors: NO_ERRORS, draft: null });
    const fieldErrors = findFieldErrors(draft.fields);
    if (Object.keys(fieldErrors).length > 0) {
      setFound({ errors: { fields: fieldErrors }, draft });
      setSaveError('Some settings need fixing');
      return null;
    }
    if (name) {
      setSaving(true);
      try {
        const { data } = await api(`/editor/types/${name}/impact`, {
          method: 'POST',
          body: { schema: toPayload(draft).schema },
        });
        if (data.length > 0) {
          setImpact(data);
          return null;
        }
      } catch (err) {
        fail(err);
        return null;
      } finally {
        setSaving(false);
      }
    }
    return commit();
  }

  const errors = found.draft ? remainingErrors(found.errors, found.draft, draft) : NO_ERRORS;
  const allFixed = countErrors(found.errors) > 0 && countErrors(errors) === 0;

  return {
    type,
    draft,
    update,
    dirty,
    saving,
    save,
    loadError,
    saveError: allFixed ? null : saveError,
    errors, // still to fix
    foundErrors: found.errors, // as the last save found them
    impact,
    confirmImpact: commit,
    cancelImpact: () => setImpact(null),
  };
}

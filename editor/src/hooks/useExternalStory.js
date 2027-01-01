// editor/src/hooks/useExternalStory.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { getPagePath } from '@/hooks/usePageTree';
import { externalFields, isNewsLink } from '@/utils/externalStory';
import { findErrors } from '@/utils/validate';

/** Today where the editor is, as "2026-05-31". */
const today = () => new Date().toLocaleDateString('en-CA');

/** The department whose page is the nearest one above a section, as the id of its term. */
function useDepartmentAbove(pageId, pageMap, active) {
  const api = useApi();
  const [terms, setTerms] = useState(null);

  useEffect(() => {
    if (!active || terms) return;
    let cancelled = false;
    api('/editor/terms/departments')
      .then(({ data }) => !cancelled && setTerms(data))
      .catch(() => {}); // the field itself says that they can't be loaded
    return () => {
      cancelled = true;
    };
  }, [api, active, terms]);

  const pages = getPagePath(pageId, pageMap).reverse();
  return pages.map(({ id }) => terms?.find((term) => term.page_id === id)?.id).find(Boolean);
}

/**
 * The details of a new story that is on another site. Its department is the one that its
 * section is in, until someone chooses others.
 *
 * @param {Object}  options
 * @param {boolean} options.active   - Whether the form is open
 * @param {Object}  options.schema   - Of the type story
 * @param {Object[]} options.types   - All content types
 * @param {string}  [options.newsSite]
 * @param {string}  options.title
 * @param {string}  options.parentId - Its section
 * @param {Object}  options.pageMap
 * @returns {{ shown, fields, change, errors, complete, check }} shown: see RecordFieldGrid;
 *   errors: none until check() finds some, which then returns false
 */
export function useExternalStory({ active, schema, types, newsSite, title, parentId, pageMap }) {
  const [values, setValues] = useState(() => ({ publishDate: today() }));
  const [checked, setChecked] = useState(false);
  const department = useDepartmentAbove(parentId, pageMap, active);
  const fields = {
    ...values,
    externalUrl: values.externalUrl?.trim() ?? '',
    departments: values.departments ?? (department ? [department] : []),
  };

  let errors = {};
  if (active) {
    errors = findErrors(schema, { ...fields, title: title.trim(), parent: parentId }, types, true);
    if (isNewsLink(fields.externalUrl, newsSite)) {
      errors.externalUrl = `For a story on ${newsSite}, choose "From ${newsSite}" above`;
    }
  }

  return {
    shown: active ? externalFields(schema, true) : [],
    fields,
    change: (name, value) => setValues((prev) => ({ ...prev, [name]: value })),
    errors: checked ? errors : {},
    complete: !!fields.externalUrl && !!fields.publishDate,
    check() {
      setChecked(true);
      return Object.keys(errors).length === 0;
    },
  };
}

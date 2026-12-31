// editor/src/hooks/useTypeSample.js

import { useMemo, useState } from 'react';
import { emptyValue, sampleSchema, sampleValue, toBlockFields } from '@/utils/typeSample';

const NO_FIELDS = [];

/**
 * What is in the form beside a content type's fields. Nothing of it is saved.
 *
 * It starts with sample content. A field keeps to its sample, also when it gets
 * another name, until someone types in it.
 *
 * @param {Array}   [fields]  - Draft fields, see utils/typeDraft
 * @param {boolean} hasSample - Without, the form starts empty
 * @returns {{ schema: Object, values: Object, change: (id: string, value: any) => void,
 *   reset: Function, resets: number, blockFields: Object }} `schema` and `values` go by
 *   field id. `reset` empties the form, and `resets` counts how often, for a `key`
 */
export function useTypeSample(fields = NO_FIELDS, hasSample) {
  const [typed, setTyped] = useState({});
  const [resets, setResets] = useState(0);
  const isEmpty = !hasSample || resets > 0;

  const schema = useMemo(() => sampleSchema(fields), [fields]);
  const values = useMemo(
    () =>
      Object.fromEntries(
        fields.map((field) => [
          field.id,
          typed[field.id] ?? (isEmpty ? emptyValue(field) : sampleValue(field)),
        ]),
      ),
    [fields, typed, isEmpty],
  );
  const blockFields = useMemo(() => toBlockFields(fields, values), [fields, values]);

  return {
    schema,
    values,
    change: (id, value) => setTyped((prev) => ({ ...prev, [id]: value })),
    reset: () => {
      setTyped({});
      setResets((n) => n + 1);
    },
    resets,
    blockFields,
  };
}

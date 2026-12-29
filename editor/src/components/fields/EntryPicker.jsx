// editor/src/components/fields/EntryPicker.jsx

import { useId, useState } from 'react';
import { useEntryOptions } from '@/hooks/useEntryOptions';
import { Field } from './Field';
import { Chip, Chips, SearchList } from './SearchList';
import { controlClass } from './styles';

/**
 * EntryPicker - finds pages, stories or people by title and picks some of them.
 *
 * @param {string}   name
 * @param {Object}   schema   - { label, description, required, placeholder }
 * @param {string}   type     - Content type name of what to pick
 * @param {string[]} value    - Ids
 * @param {number}   [max]
 * @param {Function} onChange - (ids) => void
 * @param {string}   [error]
 */
export function EntryPicker({ name, schema, type, value, max, onChange, error }) {
  const [text, setText] = useState('');
  const { options, labels, loading, error: loadError, remember } = useEntryOptions(type, text, value);
  const id = useId();
  const label = schema.label || name;
  const full = max && value.length >= max;
  const offered = options
    .filter((option) => !value.includes(option.id))
    .map((option) => ({ id: option.id, label: option.label, note: option.path }));

  const chips = value.length > 0 && (
    <Chips label={label}>
      {value.map((entryId) => (
        <Chip
          key={entryId}
          label={labels.has(entryId) ? (labels.get(entryId) ?? 'Deleted') : '...'}
          onRemove={() => onChange(value.filter((other) => other !== entryId))}
        />
      ))}
    </Chips>
  );

  return (
    <Field schema={schema} name={name} htmlFor={full ? undefined : id} error={error || loadError}>
      <div className={controlClass(error)}>
        {full ? (
          <div className="flex min-h-9.5 flex-wrap items-center gap-1.5 px-2 py-1.25">{chips}</div>
        ) : (
          <SearchList
            id={id}
            label={label}
            text={text}
            onTextChange={setText}
            options={offered}
            onChoose={(option) => {
              remember(option);
              onChange([...value, option.id]);
              setText('');
            }}
            onBackspace={() => value.length && onChange(value.slice(0, -1))}
            message={!offered.length ? (loading ? 'Searching...' : 'Nothing found') : null}
            placeholder={schema.placeholder || 'Search by title'}
            invalid={!!error}
          >
            {chips}
          </SearchList>
        )}
      </div>
    </Field>
  );
}

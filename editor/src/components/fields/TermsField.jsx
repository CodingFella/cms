// editor/src/components/fields/TermsField.jsx

import { useId, useState } from 'react';
import { useTerms } from '@/hooks/useTerms';
import { Field } from './Field';
import { Chip, Chips, SearchList } from './SearchList';
import { controlClass } from './styles';

/** The most options shown at once; typing finds the others. */
const MAX_OPTIONS = 50;

/**
 * TermsField - picks terms of a taxonomy, such as topics. Stores a list of ids.
 * Those who may add terms can add the one they typed.
 *
 * @param {{ name: string, schema: Object, value?: string[], onChange: Function, error?: string }} props
 *   schema: { taxonomy, maxItems, ordered } - with `ordered`, the first term
 *   counts most, and pressing another one puts it first
 */
export function TermsField({ name, schema, value, onChange, error }) {
  const { taxonomy, terms, loading, error: loadError, add } = useTerms(schema.taxonomy);
  const [text, setText] = useState('');
  const [addError, setAddError] = useState(null);
  const id = useId();

  const label = schema.label || name;
  const chosen = Array.isArray(value) ? value : [];
  const byId = new Map(terms.map((term) => [term.id, term]));
  const query = text.trim().toLowerCase();
  const full = schema.maxItems && chosen.length >= schema.maxItems;

  const found = terms.filter(
    (term) => !chosen.includes(term.id) && term.path.toLowerCase().includes(query),
  );
  const options = found.slice(0, MAX_OPTIONS).map((term) => ({ id: term.id, label: term.path }));
  if (query && taxonomy?.canAdd && !terms.some((term) => term.name.toLowerCase() === query)) {
    options.push({ id: null, label: `Add "${text.trim()}"` });
  }

  let message = null;
  if (loading) message = 'Loading...';
  else if (found.length > MAX_OPTIONS) message = `${found.length - MAX_OPTIONS} more. Type to find them.`;
  else if (!options.length) message = query ? 'Nothing found' : 'Nothing left to choose';

  async function choose(option) {
    setAddError(null);
    let termId = option.id;
    if (!termId) {
      try {
        termId = (await add({ name: text })).id;
      } catch (err) {
        setAddError(err.message);
        return;
      }
    }
    onChange([...chosen, termId]);
    setText('');
  }

  const chips = chosen.length > 0 && (
    <Chips label={label}>
      {chosen.map((termId, i) => {
        const term = byId.get(termId);
        const others = chosen.filter((other) => other !== termId);
        return (
          <Chip
            key={termId}
            label={term?.name || (loading ? '...' : 'Deleted term')}
            title={term?.path}
            strong={schema.ordered && chosen.length > 1}
            onFirst={schema.ordered && i > 0 ? () => onChange([termId, ...others]) : undefined}
            onRemove={() => onChange(others)}
          />
        );
      })}
    </Chips>
  );

  return (
    <Field
      schema={schema}
      name={name}
      htmlFor={full ? undefined : id}
      error={error || addError || loadError}
    >
      <div className={controlClass(error)}>
        {full ? (
          <div className="flex min-h-9.5 flex-wrap items-center gap-1.5 px-2 py-1.25">{chips}</div>
        ) : (
          <SearchList
            id={id}
            label={label}
            text={text}
            onTextChange={(next) => {
              setText(next);
              setAddError(null);
            }}
            options={options}
            onChoose={choose}
            onBackspace={() => chosen.length && onChange(chosen.slice(0, -1))}
            message={message}
            invalid={!!error}
          >
            {chips}
          </SearchList>
        )}
      </div>
    </Field>
  );
}

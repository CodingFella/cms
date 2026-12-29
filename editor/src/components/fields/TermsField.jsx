// editor/src/components/fields/TermsField.jsx

import { useId, useState } from 'react';
import { useTerms } from '@/hooks/useTerms';
import { Field } from './Field';
import { controlClass } from './styles';

/** The most options shown at once; typing finds the others. */
const MAX_OPTIONS = 50;

/**
 * TermsField - picks terms of a taxonomy, such as topics. Stores a list of ids.
 *
 * A text box that filters the list below it, with what is chosen as chips above.
 * Those who may add terms can add the one they typed.
 *
 * @param {{ name: string, schema: Object, value?: string[], onChange: Function, error?: string }} props
 *   schema: { taxonomy, maxItems, ordered } - with `ordered`, the first term
 *   counts most, and pressing another one puts it first
 */
export function TermsField({ name, schema, value, onChange, error }) {
  const { taxonomy, terms, loading, error: loadError, add } = useTerms(schema.taxonomy);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [addError, setAddError] = useState(null);
  const id = useId();

  const chosen = Array.isArray(value) ? value : [];
  const byId = new Map(terms.map((term) => [term.id, term]));
  const query = text.trim().toLowerCase();
  const full = schema.maxItems && chosen.length >= schema.maxItems;

  const found = terms.filter(
    (term) => !chosen.includes(term.id) && term.path.toLowerCase().includes(query),
  );
  const options = found.slice(0, MAX_OPTIONS);
  if (query && taxonomy?.canAdd && !terms.some((term) => term.name.toLowerCase() === query)) {
    options.push({ id: null, path: `Add "${text.trim()}"` });
  }
  const current = Math.min(active, options.length - 1);
  const showList = open && !full && !loading;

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
    setActive(0);
  }

  function handleKeyDown(event) {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      if (!open || !options.length) return;
      setActive((current + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
    } else if (key === 'Enter') {
      event.preventDefault(); // it must not submit a form around the field
      if (showList && options[current]) choose(options[current]);
    } else if (key === 'Escape' && open) {
      event.stopPropagation();
      setOpen(false);
    } else if (key === 'Backspace' && !text && chosen.length) {
      onChange(chosen.slice(0, -1));
    }
  }

  return (
    <Field schema={schema} name={name} htmlFor={id} error={error || addError || loadError}>
      <div
        className={controlClass(error)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      >
        <div className="flex min-h-9.5 flex-wrap items-center gap-1.5 px-2 py-1.25">
          {chosen.length > 0 && (
            <div role="list" aria-label={`Chosen: ${schema.label || name}`} className="contents">
              {chosen.map((termId, i) => {
                const term = byId.get(termId);
                const label = term?.name || (loading ? '...' : 'Deleted term');
                return (
                  <span
                    key={termId}
                    role="listitem"
                    title={term?.path}
                    className="flex h-6.5 max-w-full items-center rounded-control bg-panel-active pl-2"
                  >
                    {schema.ordered && i > 0 ? (
                      <button
                        type="button"
                        title="Put first"
                        aria-label={`Put ${label} first`}
                        onClick={() => onChange([termId, ...chosen.filter((other) => other !== termId)])}
                        className="truncate hover:underline"
                      >
                        {label}
                      </button>
                    ) : (
                      <span className={`truncate ${schema.ordered && chosen.length > 1 ? 'font-semibold' : ''}`}>
                        {label}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${label}`}
                      onClick={() => onChange(chosen.filter((other) => other !== termId))}
                      className="flex size-6.5 shrink-0 items-center justify-center text-ink-muted hover:text-danger-ink"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </span>
                );
              })}
            </div>
          )}
          <input
            id={id}
            role="combobox"
            aria-expanded={showList}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={showList && options[current] ? `${id}-${current}` : undefined}
            aria-invalid={error ? true : undefined}
            autoComplete="off"
            value={text}
            disabled={!!full}
            placeholder={full ? '' : loading ? 'Loading...' : 'Search'}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
              setOpen(true);
              setAddError(null);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            className="h-6.5 min-w-24 flex-1 bg-transparent px-1.5 outline-none placeholder:text-ink-faint"
          />
        </div>

        {/* In the flow and not floating, because blocks cut off what sticks out. */}
        {showList && (
          <ul
            id={`${id}-list`}
            role="listbox"
            aria-label={schema.label || name}
            className="max-h-60 overflow-y-auto border-t border-line py-1"
          >
            {options.map((option, i) => (
              <li
                key={option.id || 'add'}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === current}
                ref={i === current ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                // Before the text box loses focus, which would close the list
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(option);
                }}
                onMouseMove={() => i !== current && setActive(i)}
                className={`cursor-pointer truncate px-3.5 py-1 ${i === current ? 'bg-panel-active' : ''}`}
              >
                {option.path}
              </li>
            ))}
            {found.length > MAX_OPTIONS && (
              <li role="presentation" className="px-3.5 py-1 text-ink-muted">
                {found.length - MAX_OPTIONS} more. Type to find them.
              </li>
            )}
            {!options.length && (
              <li role="presentation" className="px-3.5 py-1 text-ink-muted">
                {query ? 'Nothing found' : 'Nothing left to choose'}
              </li>
            )}
          </ul>
        )}
      </div>
    </Field>
  );
}

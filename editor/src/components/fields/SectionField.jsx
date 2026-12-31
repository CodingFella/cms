// editor/src/components/fields/SectionField.jsx

import { useId } from 'react';
import { ChevronDown, ChevronRight } from '@/components/icons';
import { treeLabel } from '@/hooks/usePageTree';
import { useSectionPicker } from '@/hooks/useSectionPicker';
import { searchWords } from '@/utils/sectionTree';
import { Field } from './Field';
import SectionPath from './SectionPath';
import { controlClass } from './styles';

/**
 * SectionField - picks a page from the page tree, such as the one that a story
 * is below. Shows the whole path of the chosen one.
 *
 * @param {string}   name
 * @param {Object}   schema   - { label, description, required, placeholder }; one that
 *   isn't required can be cleared
 * @param {string}   value    - Id of a page, or ''
 * @param {Function} onChange - (id) => void
 * @param {string}   [error]
 * @param {Object}   pageMap  - From usePageTree
 * @param {string}   [slug]   - The last part of the item's URL, to show that URL
 */
export function SectionField({ name, schema, value, onChange, error, pageMap, slug }) {
  const picker = useSectionPicker(pageMap, value, onChange);
  const id = useId();
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;
  const label = schema.label || name;
  const section = pageMap[value];

  const description =
    slug && section ? (
      <span className="wrap-anywhere">
        URL: {section.path}/<span className="font-medium text-ink">{slug}</span>
      </span>
    ) : (
      schema.description
    );

  return (
    <Field
      schema={{ ...schema, description }}
      name={name}
      htmlFor={id}
      labelId={labelId}
      error={error}
    >
      <div
        className={controlClass(error)}
        onBlur={(e) =>
          picker.open &&
          !e.currentTarget.contains(e.relatedTarget) &&
          picker.close({ focus: false })
        }
      >
        {picker.open ? (
          <SectionTree id={id} label={label} value={value} picker={picker} invalid={!!error} />
        ) : (
          <div className="flex items-center">
            <button
              id={id}
              type="button"
              autoFocus={picker.refocus}
              aria-haspopup="tree"
              aria-expanded={false}
              aria-labelledby={`${labelId} ${valueId}`}
              onClick={picker.show}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowDown') return;
                e.preventDefault();
                picker.show();
              }}
              className="flex min-h-9.5 min-w-0 flex-1 items-center gap-3 px-3.75 py-1.25 text-left"
            >
              <span id={valueId} className={`min-w-0 flex-1 ${value ? '' : 'text-ink-faint'}`}>
                {value ? (
                  <SectionPath id={value} pageMap={pageMap} />
                ) : (
                  schema.placeholder || 'Choose a section'
                )}
              </span>
              <ChevronDown className="h-1.75 w-3 shrink-0 text-ink-muted" />
            </button>
            {value && !schema.required && (
              <button
                type="button"
                aria-label={`Clear ${label}`}
                onClick={() => onChange('')}
                className="mr-1.5 flex size-6.5 shrink-0 items-center justify-center text-ink-muted hover:text-danger-ink"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
        )}
      </div>
    </Field>
  );
}

/** The open field: a text box to search with, and the pages below it. */
function SectionTree({ id, label, value, picker, invalid }) {
  const { rows, matches, activeId, text } = picker;
  const words = searchWords(text);
  const rowId = (pageId) => `${id}-${pageId}`;

  return (
    <>
      <input
        id={id}
        autoFocus
        role="combobox"
        aria-haspopup="tree"
        aria-expanded
        aria-controls={`${id}-tree`}
        aria-autocomplete="list"
        aria-activedescendant={activeId ? rowId(activeId) : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        value={text}
        placeholder="Search"
        onChange={(e) => picker.search(e.target.value)}
        onKeyDown={picker.handleKeyDown}
        className="h-9.5 w-full bg-transparent px-3.75 outline-none placeholder:text-ink-faint"
      />
      {/* In the flow and not floating, as in SearchList. */}
      <div
        onMouseDown={(e) => e.preventDefault()} // or the text box loses focus, which closes this
        className="max-h-80 overflow-y-auto border-t border-line py-1"
      >
        <div id={`${id}-tree`} role="tree" aria-label={label}>
          {rows.map((row) => {
            const { page, depth, expanded, position, size } = row;
            const active = page.id === activeId;
            return (
              <div
                key={page.id}
                id={rowId(page.id)}
                role="treeitem"
                aria-level={depth + 1}
                aria-posinset={position}
                aria-setsize={size}
                aria-expanded={expanded}
                aria-selected={page.id === value}
                ref={active ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
                onClick={() => picker.choose(page.id)}
                onMouseMove={() => !active && picker.setActiveId(page.id)}
                style={{ paddingLeft: 8 + depth * 18 }}
                className={`flex cursor-pointer items-center gap-0.5 pr-3.5 ${
                  active ? 'bg-panel-active' : ''
                }`}
              >
                {/* For the mouse; the keyboard has the left and right arrows. */}
                <span
                  aria-hidden="true"
                  onClick={(e) => {
                    if (expanded === undefined || matches) return;
                    e.stopPropagation();
                    picker.toggle(row);
                  }}
                  className="flex h-6.5 w-6 shrink-0 items-center justify-center text-ink-muted hover:text-ink"
                >
                  {expanded !== undefined && (
                    <ChevronRight
                      className={`h-2.5 w-1.5 transition-transform ${expanded ? 'rotate-90' : ''}`}
                    />
                  )}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate ${
                    matches && !matches.has(page.id) ? 'text-ink-muted' : ''
                  }`}
                >
                  <Marked text={treeLabel(page)} words={matches?.has(page.id) ? words : []} />
                </span>
                {page.id === value && (
                  <span className="shrink-0 text-xs text-ink-muted">Current</span>
                )}
              </div>
            );
          })}
        </div>
        {!rows.length && (
          <p role="status" className="px-3.5 py-1 text-ink-muted">
            {matches ? 'Nothing found' : 'Loading...'}
          </p>
        )}
      </div>
    </>
  );
}

/** A name with the words that were searched for underlined. */
function Marked({ text, words }) {
  if (!words.length) return text;
  const pattern = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // With a group in the pattern, every second part is a match.
  return text.split(new RegExp(`(${pattern})`, 'gi')).map((part, i) =>
    i % 2 ? (
      <mark key={i} className="bg-transparent text-inherit underline decoration-ink-faint underline-offset-3">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

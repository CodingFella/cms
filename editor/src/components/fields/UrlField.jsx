// editor/src/components/fields/UrlField.jsx

import { useId, useState } from 'react';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { linkOptionId, useLinkOptions } from '@/hooks/useLinkOptions';
import { useLinkTarget } from '@/hooks/useLinkTarget';
import { toHref } from '@/utils/links';
import { isHeadingLink } from '../../../../server/src/headings.js';
import { Field } from './Field';
import { GrowingTextarea } from './GrowingTextarea';
import LinkActions from './LinkActions';
import LinkOptions from './LinkOptions';
import { controlClass } from './styles';

/**
 * UrlField - where a button or link leads: a page found by its name, or an address. With
 * `headings` in its schema also a heading of the page that it is on.
 * Below it is the name of the page, because its address may not say enough.
 *
 * @param {string}   name
 * @param {Object}   schema     - { label, description, required, headings }
 * @param {string|Object} value - A path for a page of this site, else a full address; or a
 *   link to a heading, as in server/src/headings.js
 * @param {Function} onChange   - (url) => void
 * @param {string}   [error]
 * @param {string}   [pageId]   - The page to suggest others from; default: the open one
 * @param {Function} [onEnter]  - Enter, when there is nothing to choose
 * Other props go to the text box.
 */
export function UrlField({
  name,
  schema,
  value: stored,
  onChange,
  error,
  pageId,
  onEnter,
  ...props
}) {
  const document = usePageDocumentContext();
  const headings = schema.headings ? document?.headings : undefined;
  const link = isHeadingLink(stored) ? stored : null;
  const linked = link && headings?.find(link);
  const value = link ? (linked ?? link).text : stored || '';
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  // A chosen heading isn't something to search for, so then there is all to choose from.
  const search = useLinkOptions(
    open ? (link ? '' : value) : null,
    pageId ?? document?.pageId,
    open ? headings?.list() : undefined,
  );
  const { options, current, chosen, moveCurrent } = search;

  // Not while typing, when it is only part of an address.
  const href = open || link ? null : toHref(value);
  const target = useLinkTarget(href);
  const unusable = !open && !link && !!value.trim() && !href;

  function choose({ url, position }) {
    onChange(position === undefined ? url : headings.toLink(position));
    setOpen(false);
  }

  function handleBlur(event) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setOpen(false);
    if (link) return;
    // "scu.edu/map" becomes a full address.
    const url = toHref(value);
    if (url && url !== value) onChange(url);
  }

  function handleKeyDown(event) {
    const { key } = event;
    if (event.target.id !== id || event.target.readOnly) return;
    if (key === 'ArrowDown' && !open && (!value || link)) setOpen(true);
    else if (open && (key === 'ArrowDown' || key === 'ArrowUp')) {
      moveCurrent(key === 'ArrowDown' ? 1 : -1);
    } else if (open && key === 'Escape') setOpen(false);
    else if (key === 'Enter' && !event.nativeEvent.isComposing) {
      if (open && chosen) choose(chosen);
      else onEnter?.();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <Field schema={schema} name={name} htmlFor={id} error={error}>
      <div className={controlClass(error)} onBlur={handleBlur} onKeyDown={handleKeyDown}>
        <div className="flex items-start">
          {/* A textarea can't have the role "combobox", but may point at a list. */}
          <GrowingTextarea
            {...props}
            id={id}
            bare
            singleLine
            value={value}
            onChange={(text) => {
              onChange(text);
              setOpen(true);
            }}
            onClick={() => (!value || link) && !props.readOnly && setOpen(true)}
            aria-autocomplete="list"
            aria-controls={open ? listId : undefined}
            aria-activedescendant={open ? linkOptionId(listId, current) : undefined}
            aria-describedby={`${id}-target`}
            aria-invalid={!!error || undefined}
            autoComplete="off"
            spellCheck={false}
            placeholder={headings ? 'Find a heading or page, or paste a link' : 'Find a page or paste a link'}
            className="min-w-0 flex-1"
          />
          {target?.openUrl && (
            <div className="p-1.25 pl-0">
              <LinkActions openUrl={target.openUrl} />
            </div>
          )}
        </div>
        {open && <LinkOptions id={listId} search={search} onChoose={choose} />}
      </div>
      <span role="status" className="sr-only">
        {open && options.length > 0 && `${options.length} to choose from`}
      </span>
      <div id={`${id}-target`} className="text-xs text-ink-muted empty:hidden">
        {linked && !open && 'Leads to this heading on this page'}
        {link && headings && !linked && !error && (
          <span className="text-warning">This heading is no longer on this page</span>
        )}
        {target?.isPage && target.name && (
          <span className={target.missing ? 'text-warning' : ''}>
            {target.missing ? target.name : `Leads to ${target.name}`}
          </span>
        )}
        {unusable && !error && (
          <span className="text-warning">
            This isn&apos;t an address. Choose a page from the list, or paste a full address.
          </span>
        )}
      </div>
    </Field>
  );
}

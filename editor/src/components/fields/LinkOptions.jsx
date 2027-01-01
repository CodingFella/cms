// editor/src/components/fields/LinkOptions.jsx

import { HeadingIcon, LinkIcon, PageIcon } from '@/components/icons';
import { linkOptionId } from '@/hooks/useLinkOptions';

/** Further in for each level, so that they read like a table of contents. */
const INDENT = { 3: 'pl-7', 4: 'pl-11', 5: 'pl-15', 6: 'pl-19' };

/**
 * LinkOptions - the headings and pages to choose from below a text box that keeps the focus.
 *
 * @param {string}   id       - Of the list, for the text box's `aria-controls`
 * @param {Object}   search   - From useLinkOptions
 * @param {Function} onChoose - (option) => void
 */
export default function LinkOptions({ id, search, onChoose }) {
  const { options, current, message, setCurrent } = search;
  if (!options.length && !message) return null;

  const groups = [];
  options.forEach((option, index) => {
    if (groups.at(-1)?.name !== option.group) groups.push({ name: option.group, items: [] });
    groups.at(-1).items.push({ option, index });
  });

  // Not a <ul>: in the page document, .richtext-body would style it.
  return (
    <div className="max-h-65 overflow-y-auto border-t border-line py-1">
      <div id={id} role="listbox" aria-label="Where it can lead">
        {groups.map(({ name, items }) => (
          <div key={name} {...(name && { role: 'group', 'aria-label': name })}>
            {name && (
              <div aria-hidden="true" className="px-3 py-1 text-xs text-ink-muted">
                {name}
              </div>
            )}
            {items.map(({ option, index }) => (
              <Option
                key={option.id}
                id={linkOptionId(id, index)}
                option={option}
                isCurrent={index === current}
                onPoint={() => index !== current && setCurrent(index)}
                onChoose={() => onChoose(option)}
              />
            ))}
          </div>
        ))}
      </div>
      {message && (
        <div role="status" className="px-3 py-1 text-ink-muted">
          {message}
        </div>
      )}
    </div>
  );
}

function Option({ id, option, isCurrent, onPoint, onChoose }) {
  const isHeading = option.position !== undefined;
  const Icon = isHeading ? HeadingIcon : option.typed ? LinkIcon : PageIcon;
  return (
    <div
      id={id}
      role="option"
      aria-selected={isCurrent}
      ref={isCurrent ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : undefined}
      onMouseDown={(e) => e.preventDefault()} // keeps the focus in the text box
      onClick={onChoose}
      onMouseMove={onPoint}
      className={`flex cursor-pointer gap-2.5 py-1.25 pr-3 ${INDENT[option.level] || 'pl-3'} ${isCurrent ? 'bg-panel-active' : ''}`}
    >
      <Icon className="mt-0.75 size-3.5 shrink-0 text-ink-muted" />
      <div className="min-w-0">
        <div className="truncate font-medium">{option.label}</div>
        {!option.typed && !isHeading && (
          <div className="truncate text-xs text-ink-muted">{option.url}</div>
        )}
      </div>
    </div>
  );
}

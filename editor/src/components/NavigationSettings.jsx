// editor/src/components/NavigationSettings.jsx
// The settings of a page about section navigation, which the site builds from
// the page tree. Stored as `sectionMenu`, `hideFromMenu` and `menuLabel`.

import { useState } from 'react';
import { BooleanField } from '@/components/fields/BooleanField';
import { TextField } from '@/components/fields/TextField';

const titleOf = (page) => page.fields?.title || 'Untitled';

/**
 * StartNavigation - makes a page the main page of a section.
 *
 * @param {Object}   page
 * @param {Object}   [section]  - See ListedInNavigation
 * @param {Function} [onChange] - (fields) => void; omit for roles that can't edit
 */
export function StartNavigation({ page, section, onChange }) {
  const starts = !!page.fields?.sectionMenu;
  return (
    <>
      <BooleanField
        name="sectionMenu"
        schema={{
          label: 'Start new navigation from this page',
          description: `It then lists the pages below ${titleOf(page)}, here and on all of them.`,
        }}
        value={starts}
        disabled={!onChange}
        onChange={(on) => onChange({ sectionMenu: on })}
      />
      {/* Its name is the navigation's title. In a section it is set below. */}
      {starts && !section && <NavigationName page={page} onChange={onChange} />}
    </>
  );
}

/**
 * ListedInNavigation - whether the section a page is in lists it, and how.
 *
 * @param {Object}   page
 * @param {Object}   section    - The nearest page above that starts navigation
 * @param {Object}   [hiddenBy] - From navigationState: a page above that hides it
 * @param {Function} [onChange] - (fields) => void; omit for roles that can't edit
 */
export function ListedInNavigation({ page, section, hiddenBy, onChange }) {
  const { sectionMenu, hideFromMenu } = page.fields || {};
  return (
    <>
      <BooleanField
        name="hideFromMenu"
        schema={{
          label: `Show in the ${titleOf(section)} navigation`,
          description: hiddenBy
            ? `Not shown now, because ${titleOf(hiddenBy)} above it is hidden.`
            : 'Off also hides the pages below this one.',
        }}
        value={!hideFromMenu}
        disabled={!onChange}
        onChange={(on) => onChange({ hideFromMenu: !on })}
      />
      {(!hideFromMenu || sectionMenu) && <NavigationName page={page} onChange={onChange} />}
    </>
  );
}

/** Saves like the page's title: on Enter, or when leaving the field. */
function NavigationName({ page, onChange }) {
  const saved = page.fields?.menuLabel || '';
  const [label, setLabel] = useState(saved);
  if (!onChange) return null;

  function commit() {
    if (label.trim() !== saved) onChange({ menuLabel: label.trim() });
  }

  return (
    <div onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}>
      <TextField
        name="menuLabel"
        schema={{
          label: 'Name in the navigation',
          description: "Leave empty to use the page's title.",
          maxLength: 80,
        }}
        value={label}
        onChange={setLabel}
      />
    </div>
  );
}

// editor/src/components/PageMenu.jsx

import { useState } from 'react';
import { BooleanField } from '@/components/fields/BooleanField';
import { TextField } from '@/components/fields/TextField';
import { ChevronDown } from '@/components/icons';
import AddButton from '@/components/AddButton';
import MoveButtons from '@/components/MoveButtons';
import Popover from '@/components/Popover';

/**
 * PageMenu - under a page's title: its place in the section menu, which the site
 * builds from the page tree.
 *
 * @param {Object}   page
 * @param {Object}   [section]    - The nearest page above whose menu lists this one
 * @param {Array}    siblings     - See MoveButtons
 * @param {Function} [onChange]   - (fields) => void; omit for roles that can't edit
 * @param {Function} [onReorder]  - See MoveButtons; omit for roles that can't approve
 * @param {Function} [onAddLink]  - Adds a link below this page
 */
export default function PageMenu({ page, section, siblings, onChange, onReorder, onAddLink }) {
  const { sectionMenu, hideFromMenu } = page.fields || {};
  const state = sectionMenu ? 'starts here' : !section ? 'none' : hideFromMenu ? 'hidden' : 'shown';

  return (
    <Popover
      trigger={
        <>
          <span className="text-ink-muted">Menu:</span> {state}
          <ChevronDown className="h-1.5 w-2.5" />
        </>
      }
    >
      {() => (
        <>
          <BooleanField
            name="sectionMenu"
            schema={{
              label: 'Section menu',
              description: 'Shows a menu of the pages below, on this page and on all of them.',
            }}
            value={!!sectionMenu}
            disabled={!onChange}
            onChange={(on) => onChange({ sectionMenu: on })}
          />
          {section && (
            <BooleanField
              name="hideFromMenu"
              schema={{
                label: `Show in the ${section.fields?.title || 'Untitled'} menu`,
                description: 'Off also hides the pages below this one.',
              }}
              value={!hideFromMenu}
              disabled={!onChange}
              onChange={(on) => onChange({ hideFromMenu: !on })}
            />
          )}
          {onChange && (section || sectionMenu) && (
            <MenuLabel
              key={page.id}
              saved={page.fields.menuLabel || ''}
              onSave={(menuLabel) => onChange({ menuLabel })}
            />
          )}
          {onReorder && <MoveButtons id={page.id} siblings={siblings} onReorder={onReorder} />}
          {onAddLink && <AddButton onClick={onAddLink}>Add link below this page</AddButton>}
        </>
      )}
    </Popover>
  );
}

/** Saves like the page's title: on Enter, or when leaving the field. */
function MenuLabel({ saved, onSave }) {
  const [label, setLabel] = useState(saved);

  function commit() {
    if (label.trim() !== saved) onSave(label.trim());
  }

  return (
    <div onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}>
      <TextField
        name="menuLabel"
        schema={{
          label: 'Name in the menu',
          description: "Leave empty to use the page's title.",
          maxLength: 80,
        }}
        value={label}
        onChange={setLabel}
      />
    </div>
  );
}

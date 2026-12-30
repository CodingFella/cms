// editor/src/components/document/ListColumns.jsx

import { CheckIcon } from '@/components/icons';
import { rowMenuItemClass } from '@/components/rowMenuStyles';

const OPTIONS = [
  { columns: 1, label: 'One column' },
  { columns: 2, label: 'Two columns' },
  { columns: 3, label: 'Three columns' },
];

/**
 * ListColumns - the part of a list's menu that sets how many columns it has.
 *
 * @param {number}   current  - 1, 2 or 3
 * @param {Function} onSelect - (columns) => void
 */
export default function ListColumns({ current, onSelect }) {
  return (
    <div role="group" aria-label="Columns">
      {OPTIONS.map(({ columns, label }) => (
        <button
          key={columns}
          type="button"
          aria-pressed={columns === current}
          // Don't take the focus, and thereby the selection, from the editor.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onSelect(columns)}
          className={`${rowMenuItemClass} min-h-8`}
        >
          <CheckIcon className={`h-4 w-3.5 ${columns === current ? '' : 'invisible'}`} />
          {label}
        </button>
      ))}
    </div>
  );
}

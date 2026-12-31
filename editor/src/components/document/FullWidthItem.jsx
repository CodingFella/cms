// editor/src/components/document/FullWidthItem.jsx

import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { FitWidthIcon } from '@/components/icons';
import { rowMenuItem } from '@/components/rowMenuItem';

/**
 * FullWidthItem - in the menu of a block or text: puts the full width line above it, or
 * takes that away.
 *
 * @param {'start'|'end'} action - From fullWidthAction
 * @param {number} pos - The row's position in the document
 */
export default function FullWidthItem({ action, pos }) {
  const { toggleFullWidth } = usePageDocumentContext();
  return (
    <button type="button" onClick={() => toggleFullWidth(pos)} className={`${rowMenuItem} whitespace-nowrap`}>
      <FitWidthIcon className="h-4 w-3.5" />
      {action === 'end' ? 'End full width' : 'Full width from here'}
    </button>
  );
}

// editor/src/components/MoveButtons.jsx

import Button from '@/components/Button';
import { arrayMove } from '@/utils/sorting';

/**
 * MoveButtons - moves a link among the pages and links with the same parent, for
 * anyone who doesn't drag it in the page tree.
 *
 * @param {string}   id
 * @param {Array}    siblings  - Itself included, in order
 * @param {Function} onReorder - (ids) => void
 */
export default function MoveButtons({ id, siblings, onReorder }) {
  const index = siblings.findIndex((sibling) => sibling.id === id);
  if (index === -1 || siblings.length < 2) return null;

  const move = (to) => onReorder(arrayMove(siblings, index, to).map((sibling) => sibling.id));

  return (
    <div>
      <div className="flex items-center gap-2.5">
        {/* aria-disabled, so the button in use keeps the focus at the end */}
        <Button
          variant="secondary"
          aria-disabled={index === 0}
          onClick={() => index > 0 && move(index - 1)}
          className="aria-disabled:cursor-not-allowed aria-disabled:text-ink-faint"
        >
          Move up
        </Button>
        <Button
          variant="secondary"
          aria-disabled={index === siblings.length - 1}
          onClick={() => index < siblings.length - 1 && move(index + 1)}
          className="aria-disabled:cursor-not-allowed aria-disabled:text-ink-faint"
        >
          Move down
        </Button>
        <span role="status" className="text-ink-muted">
          {index + 1} of {siblings.length}
        </span>
      </div>
      <p className="mt-1.25 text-xs text-ink-muted">Visitors see a new order right away.</p>
    </div>
  );
}

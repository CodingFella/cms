// editor/src/components/fields/LinkActions.jsx

import { EditIcon, ExternalLinkIcon, TrashIcon } from '@/components/icons';

const ACTION_CLASS =
  'flex size-7 items-center justify-center rounded-control text-ink-muted hover:bg-panel hover:text-ink focus-visible:-outline-offset-2 pointer-coarse:size-9';

function Action({ title, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      // Don't take the focus from the editor.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={ACTION_CLASS}
    >
      {children}
    </button>
  );
}

/**
 * LinkActions - what can be done with a link. Leaves out what it isn't given.
 *
 * @param {string|null} [openUrl]
 * @param {Function} [onEdit]
 * @param {Function} [onRemove]
 */
export default function LinkActions({ openUrl, onEdit, onRemove }) {
  return (
    <div className="flex shrink-0 gap-0.5">
      {openUrl && (
        <a
          href={openUrl}
          target="_blank"
          rel="noopener"
          title="Open in a new tab"
          aria-label="Open in a new tab"
          onMouseDown={(e) => e.preventDefault()}
          className={ACTION_CLASS}
        >
          <ExternalLinkIcon className="size-3.5" />
        </a>
      )}
      {onEdit && (
        <Action title="Edit link" onClick={onEdit}>
          <EditIcon className="size-3.5" />
        </Action>
      )}
      {onRemove && (
        <Action title="Remove link" onClick={onRemove}>
          <TrashIcon className="size-3.25" />
        </Action>
      )}
    </div>
  );
}

// editor/src/components/EntryActions.jsx

import { useState, useEffect } from 'react';
import Button from '@/components/Button';
import StatusBadge from '@/components/StatusBadge';
import { MoreIcon } from '@/components/icons';
import { getDisplayStatus } from '@/utils/status';
import { arrayMove } from '@/utils/sorting';
import { formatTimeAgo } from '@/utils/time';

const menuItemClass =
  'block w-full rounded-control px-2.5 py-1 text-left hover:bg-panel aria-disabled:cursor-not-allowed aria-disabled:text-ink-faint';

/**
 * EntryActions - sticky bar under the title: status, last save, and actions.
 *
 * The status is the page's or layout's as a whole, and Approve publishes all of
 * it, blocks included.
 *
 * @param {Object}   entry        - The page or layout
 * @param {string}   [lastSavedAt] - ISO timestamp of the most recent save
 * @param {string}   [previewUrl] - Draft preview in a new tab; omit to hide.
 *   With `onTogglePreview`, only used where the side-by-side one doesn't fit
 * @param {boolean}  [previewOpen]
 * @param {Function} [onTogglePreview] - Open or close the side-by-side preview
 * @param {string}   [note]       - Shown while something waits for approval
 * @param {boolean}  dirty        - There are unsaved changes
 * @param {boolean}  saving
 * @param {Function} [onSave]     - Omit when nothing here is saved as a whole
 * @param {string}   [saveError]
 * @param {boolean}  canApprove   - True if anything needs approval
 * @param {Function} [onApprove]  - Omit for roles that can't approve
 * @param {boolean}  approving    - True while the request is in flight
 * @param {string}   [approveError]
 * @param {Array}    [siblings]   - With onReorder: the pages and links with the
 *   same parent, itself included, in order
 * @param {Function} [onReorder]  - (ids) => void; omit for roles that can't approve
 * @param {Function} [onAddLink]  - Adds a link below this page
 * @param {Function} [onDelete]   - Omit for roles that can't delete
 */
export default function EntryActions({
  entry,
  lastSavedAt,
  previewUrl,
  previewOpen,
  onTogglePreview,
  note,
  dirty,
  saving,
  onSave,
  saveError,
  canApprove,
  onApprove,
  approving,
  approveError,
  siblings = [],
  onReorder,
  onAddLink,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const place = siblings.findIndex(({ id }) => id === entry.id);
  const canMove = !!onReorder && place !== -1 && siblings.length > 1;

  // Tick so the relative "... min ago" label stays current between saves.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-5 border-b border-line bg-white px-(--gutter) whitespace-nowrap">
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-ink-muted">Status:</span>
        <StatusBadge entry={entry} />
      </div>
      {dirty && <p className="shrink-0 text-ink-muted">Unsaved changes</p>}
      {!dirty && lastSavedAt && (
        <p className="shrink-0">
          <span className="text-ink-muted">Last saved:</span>{' '}
          <span className="font-semibold">{formatTimeAgo(lastSavedAt, now)}</span>
        </p>
      )}
      {note && getDisplayStatus(entry).letter !== 'P' && (
        <p className="min-w-0 truncate text-ink-muted">{note}</p>
      )}

      <div className="ml-auto flex min-w-0 items-center gap-2.5">
        {(saveError || approveError) && (
          <p
            role="alert"
            title={saveError || approveError}
            className="min-w-0 truncate text-danger-ink"
          >
            {saveError || approveError}
          </p>
        )}
        {onTogglePreview && (
          <Button
            variant="secondary"
            onClick={onTogglePreview}
            aria-pressed={previewOpen}
            className={`max-lg:hidden ${previewOpen ? 'bg-panel-active' : ''}`}
          >
            Preview
          </Button>
        )}
        {previewUrl && (
          <Button
            variant="secondary"
            href={previewUrl}
            target="_blank"
            rel="noopener"
            className={onTogglePreview ? 'lg:hidden' : ''}
          >
            Preview
          </Button>
        )}
        {onSave && (
          <Button variant="secondary" onClick={onSave} disabled={!dirty || saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        )}
        {onApprove && (
          <Button onClick={onApprove} disabled={!canApprove || saving || approving} className="px-5">
            {approving ? 'Approving...' : 'Approve'}
          </Button>
        )}
        {(canMove || onAddLink || onDelete) && (
          <div
            className="relative shrink-0"
            onKeyDown={(e) => e.key === 'Escape' && setMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="More options"
              aria-expanded={menuOpen}
              className="flex size-8 items-center justify-center rounded border border-line hover:border-ink-faint hover:bg-panel"
            >
              <MoreIcon className="w-3" />
            </button>
            {menuOpen && (
              <>
                {/* Click-outside backdrop */}
                <div className="fixed inset-0" onClick={() => setMenuOpen(false)} />
                <div
                  className={`absolute right-0 top-10 flex flex-col divide-y divide-line rounded border border-line bg-white shadow-lg *:p-1.25 ${
                    canMove || onAddLink ? 'w-60' : 'w-40'
                  }`}
                >
                  {canMove && (
                    <MoveItems place={place} siblings={siblings} onReorder={onReorder} />
                  )}
                  {onAddLink && (
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onAddLink();
                        }}
                        className={menuItemClass}
                      >
                        Add link below this page
                      </button>
                    </div>
                  )}
                  {onDelete && (
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onDelete();
                        }}
                        className={`${menuItemClass} text-danger-ink`}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Moves a page without dragging. The menu stays open, to move it further. */
function MoveItems({ place, siblings, onReorder }) {
  const items = [
    ['Move up', place - 1],
    ['Move down', place + 1],
  ];
  return (
    <div>
      {items.map(([label, to]) => {
        const possible = to >= 0 && to < siblings.length;
        return (
          // aria-disabled, so the button in use keeps the focus at the end
          <button
            key={label}
            type="button"
            aria-disabled={!possible}
            onClick={() =>
              possible && onReorder(arrayMove(siblings, place, to).map(({ id }) => id))
            }
            className={menuItemClass}
          >
            {label}
          </button>
        );
      })}
      <p className="px-2.5 pt-0.5 pb-1 text-xs whitespace-normal text-ink-muted">
        <span role="status">
          {place + 1} of {siblings.length}.
        </span>{' '}
        Visitors see a new order right away.
      </p>
    </div>
  );
}

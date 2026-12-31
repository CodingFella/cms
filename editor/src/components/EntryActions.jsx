// editor/src/components/EntryActions.jsx

import { useState, useEffect } from 'react';
import Button from '@/components/Button';
import StatusBadge from '@/components/StatusBadge';
import { MoreIcon } from '@/components/icons';
import { canPublish } from '@/utils/status';
import { formatTimeAgo } from '@/utils/time';

const menuItemClass =
  'block w-full rounded-control px-2.5 py-1 text-left hover:bg-panel';

/**
 * EntryActions - sticky bar under the title: status, last save, and actions.
 *
 * The status is the page's or layout's as a whole, and Publish makes all of it
 * live, blocks included.
 *
 * @param {Object}   entry        - The page or layout
 * @param {string}   [lastSavedAt] - ISO timestamp of the most recent save
 * @param {string}   [previewUrl] - Draft preview in a new tab; omit to hide.
 *   With `onTogglePreview`, only used where the side-by-side one doesn't fit, and for
 *   Cmd+click or Ctrl+click
 * @param {boolean}  [previewOpen]
 * @param {Function} [onTogglePreview] - Open or close the side-by-side preview
 * @param {string}   [note]       - Shown while something is unpublished
 * @param {boolean}  dirty        - There are unsaved changes
 * @param {boolean}  saving
 * @param {Function} [onSave]     - Omit when nothing here is saved as a whole
 * @param {string}   [saveError]
 * @param {boolean}  canApprove   - True if anything is unpublished
 * @param {Function} [onApprove]  - Omit for roles that can't publish
 * @param {boolean}  approving    - True while the request is in flight
 * @param {string}   [approveError]
 * @param {Function} [onAdd]      - Adds a page or link below this page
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
  onAdd,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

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
      {note && canPublish(entry) && (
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
            onClick={(event) => {
              if (previewUrl && (event.metaKey || event.ctrlKey)) {
                window.open(previewUrl, '_blank', 'noopener');
              } else {
                onTogglePreview();
              }
            }}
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
            {approving ? 'Publishing...' : 'Publish'}
          </Button>
        )}
        {(onAdd || onDelete) && (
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
                  className="absolute right-0 top-10 flex w-40 flex-col divide-y divide-line rounded border border-line bg-white shadow-lg *:p-1.25"
                >
                  {onAdd && (
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onAdd();
                        }}
                        className={menuItemClass}
                      >
                        Add subsection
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

// editor/src/components/media/MediaDetails.jsx

import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { treeUrl } from '@/hooks/usePageTree';
import Button from '@/components/Button';
import { Field } from '@/components/fields/Field';
import { controlClass } from '@/components/fields/styles';
import { CloseIcon } from '@/components/icons';
import { useMedia } from '@/hooks/useMedia';
import { useModalFocus } from '@/hooks/useModalFocus';
import { MAX_ALT_LENGTH, formatBytes } from '@/utils/media';

function Usage({ usage, onClose }) {
  if (usage.length === 0) return <p className="text-ink-muted">Not used anywhere.</p>;
  return (
    <ul>
      {usage.map((entry) => (
        <li key={entry.id} className="truncate">
          <Link to={entry.entry_type === 'layout' ? `/layouts/${entry.id}` : treeUrl(entry)} onClick={onClose} className="underline">
            {entry.title}
          </Link>
          {entry.entry_type === 'layout' && <span className="text-ink-muted"> (layout)</span>}
        </li>
      ))}
    </ul>
  );
}

/**
 * MediaDetails - dialog for one image: its alt text, file and where it is used.
 *
 * @param {Object}   media       - From the list or a field; the rest is fetched
 * @param {boolean}  canEdit
 * @param {Function} onSaved     - (media) => void, after the alt text is saved
 * @param {Function} [onDeleted] - Omit where the image can't be deleted
 * @param {Function} onClose
 */
export default function MediaDetails({ media: known, canEdit, onSaved, onDeleted, onClose }) {
  const { media: loaded, error: loadError, saveAlt, remove } = useMedia(known.id);
  const media = loaded ?? known;
  const modal = useModalFocus(onClose);
  const titleId = useId();
  const altId = useId();

  const [alt, setAlt] = useState(known.alt);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);
  const inUse = loaded?.usage.length > 0;

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      onSaved(await saveAlt(alt));
      onClose();
    });

  const deleteImage = () =>
    run(async () => {
      await remove();
      onDeleted(media);
    });

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex overflow-y-auto bg-white/75 p-6 text-ui backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        {...modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="m-auto w-full max-w-220 rounded border border-line bg-white p-7.5 shadow-2xl outline-none"
      >
        <div className="mb-5 flex items-start justify-between gap-5">
          <h2 id={titleId} className="min-w-0 text-xl font-medium wrap-anywhere">
            {media.filename}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 flex size-8 shrink-0 items-center justify-center text-ink-muted hover:text-ink"
          >
            <CloseIcon className="size-4" />
          </button>
        </div>

        <div className="grid gap-7.5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex items-center justify-center self-start overflow-hidden rounded border border-line bg-panel">
            <img
              src={media.src}
              alt={media.alt}
              width={media.width}
              height={media.height}
              className="h-auto max-h-100 w-auto max-w-full"
            />
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <Field
              htmlFor={altId}
              length={alt.length}
              schema={{
                label: 'Alt text',
                description:
                  'Read aloud to people who can\'t see the image. Leave it empty only for decoration. Changes show on every page using the image right away.',
                maxLength: MAX_ALT_LENGTH,
              }}
            >
              <textarea
                id={altId}
                rows={4}
                value={alt}
                maxLength={MAX_ALT_LENGTH}
                disabled={!canEdit}
                onChange={(e) => setAlt(e.target.value)}
                className={`${controlClass()} resize-y px-3.75 py-2.5 outline-none disabled:bg-panel disabled:text-ink-muted`}
              />
            </Field>

            <div>
              <h3 className="font-semibold">Used on</h3>
              {loaded ? <Usage usage={loaded.usage} onClose={onClose} /> : <p className="text-ink-muted">{loadError || 'Loading...'}</p>}
            </div>

            <p className="text-ink-muted">
              {media.width} x {media.height} px, {formatBytes(media.size)}
              <br />
              <a href={media.url} target="_blank" rel="noreferrer" className="underline hover:text-ink">
                Open full size
              </a>
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-5 text-danger-ink">
            {error}
          </p>
        )}

        {canEdit && (
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {onDeleted &&
              (confirming ? (
                <>
                  <span>Delete this image for good?</span>
                  <Button variant="danger" onClick={deleteImage} disabled={busy}>
                    Delete
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>
                    Keep
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => setConfirming(true)}
                  disabled={!loaded || inUse}
                  title={inUse ? 'Take it off the pages above first' : undefined}
                >
                  Delete image
                </Button>
              ))}
            <Button onClick={save} disabled={busy || alt.trim() === known.alt} className="ml-auto">
              Save
            </Button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

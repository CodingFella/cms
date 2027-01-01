// editor/src/components/media/MediaBrowser.jsx

import { useRef, useState } from 'react';
import Button from '@/components/Button';
import { inputClass } from '@/components/fields/styles';
import { IMAGE_TYPES } from '@/utils/media';

/** One image. `place`: its number among the picked ones, 0 if it isn't; undefined where only one is picked. */
function Tile({ media, onSelect, place, disabled }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(media)}
      disabled={disabled}
      aria-pressed={place === undefined ? undefined : place > 0}
      className="group/tile relative flex min-w-0 flex-col rounded text-left disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
    >
      {place > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-2 left-2 z-1 flex size-6 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white tabular-nums ring-2 ring-white"
        >
          {place}
        </span>
      )}
      <span
        className={`flex aspect-4/3 w-full items-center justify-center overflow-hidden rounded border bg-panel transition-colors ${
          place > 0 ? 'border-ink ring-1 ring-ink' : 'border-line-strong group-hover/tile:border-ink-faint'
        }`}
      >
        <img
          src={media.thumbnail}
          alt=""
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full object-contain"
        />
      </span>
      <span className="mt-2 w-full truncate font-semibold">{media.filename}</span>
      <span className={`w-full truncate text-xs ${media.alt ? 'text-ink-muted' : 'text-warning'}`}>
        {media.alt || 'No alt text'}
      </span>
    </button>
  );
}

/**
 * MediaBrowser - search, upload (button or drop) and the images as tiles.
 *
 * @param {Object}   library    - From useMediaLibrary
 * @param {Function} onSelect   - (media) => void
 * @param {string[]} [picked]   - For picking several: the IDs so far, in order
 * @param {boolean}  [isFull]   - No more can be picked
 * @param {Function} [onUpload] - (files) => void; omit for roles that can't add
 */
export default function MediaBrowser({ library, onSelect, onUpload, picked, isFull }) {
  const { items, total, loading, error, search, setSearch, uploading, uploadErrors } = library;
  const fileRef = useRef(null);
  const [dropping, setDropping] = useState(false);
  const canUpload = onUpload && !uploading;

  function send(fileList) {
    const files = [...fileList];
    if (files.length > 0 && canUpload) onUpload(files);
  }

  const holdsFiles = (e) => e.dataTransfer?.types?.includes('Files');

  return (
    <div
      onDragOver={(e) => {
        if (!holdsFiles(e)) return;
        // Even when it can't be uploaded: the browser would open the file.
        e.preventDefault();
        e.dataTransfer.dropEffect = canUpload ? 'copy' : 'none';
        setDropping(!!canUpload);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDropping(false);
      }}
      onDrop={(e) => {
        if (!holdsFiles(e)) return;
        e.preventDefault();
        setDropping(false);
        send(e.dataTransfer.files);
      }}
      className={`flex min-h-80 flex-1 flex-col rounded outline-offset-10 ${
        dropping ? 'outline-2 outline-dashed outline-sky' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="w-full max-w-100 min-w-40 flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search images"
            placeholder="Search by file name or alt text"
            className={inputClass()}
          />
        </div>
        {onUpload && (
          <>
            <Button
              onClick={() => fileRef.current.click()}
              disabled={!!uploading}
              className="h-10 px-4"
            >
              Upload images
            </Button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={IMAGE_TYPES}
              aria-label="Choose images to upload"
              hidden
              onChange={(e) => {
                send(e.target.files);
                e.target.value = ''; // so the same file can be chosen again
              }}
            />
          </>
        )}
        <p role="status" className="min-w-0 truncate text-ink-muted">
          {uploading &&
            `Uploading ${uploading.count > 1 ? `${uploading.index + 1} of ${uploading.count}: ` : ''}${uploading.name}`}
        </p>
      </div>
      {onUpload && (
        <p className="mt-2 text-xs text-ink-muted">
          Or drop images here. JPEG, PNG, WebP or GIF, up to 20 MB each.
        </p>
      )}

      {uploadErrors.length > 0 && (
        <ul role="alert" className="mt-4 rounded border border-danger/50 bg-danger/5 px-4 py-2.5 text-danger-ink">
          {uploadErrors.map(({ name, message }, i) => (
            <li key={i} className="wrap-anywhere">
              {name}: {message}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-4 text-danger-ink">
          The images could not be loaded: {error}
        </p>
      )}

      {items.length > 0 && (
        <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-5 gap-y-6">
          {items.map((media) => (
            <Tile
              key={media.id}
              media={media}
              onSelect={onSelect}
              place={picked && picked.indexOf(media.id) + 1}
              disabled={isFull && !picked.includes(media.id)}
            />
          ))}
        </div>
      )}
      {!loading && !error && items.length === 0 && (
        <p className="mt-6 rounded border border-dashed border-line-strong p-10 text-center text-ink-muted">
          {search ? `No images match "${search}".` : 'No images yet.'}
        </p>
      )}

      {items.length < total && (
        <div className="mt-7.5 flex items-center justify-center gap-4">
          <span className="text-ink-muted tabular-nums">
            {items.length} of {total}
          </span>
          <Button variant="secondary" onClick={library.loadMore} disabled={library.loadingMore}>
            {library.loadingMore ? 'Loading...' : 'Load more'}
          </Button>
        </div>
      )}
    </div>
  );
}

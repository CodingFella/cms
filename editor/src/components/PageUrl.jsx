// editor/src/components/PageUrl.jsx

import { useState } from 'react';
import Button from '@/components/Button';
import Popover from '@/components/Popover';
import { Field } from '@/components/fields/Field';
import { controlClass } from '@/components/fields/styles';

// Public site origin. Empty in production (same origin); set via VITE_PUBLIC_URL in dev.
const PUBLIC_BASE = import.meta.env.VITE_PUBLIC_URL || '';

/**
 * PageUrl - a page's address, and a form to change the last part of it. A
 * published page keeps its address when renamed, so this is how to change it.
 *
 * @param {Object}   page
 * @param {number}   pagesBelow - How many pages have this one in their address
 * @param {Function} [onSlugChange] - async (slug) => void, throws if refused;
 *   omit for roles that can't edit
 */
export default function PageUrl({ page, pagesBelow, onSlugChange }) {
  const { path, live_path: livePath } = page;
  const pending = livePath && livePath !== path;

  return (
    <>
      <div className="flex min-w-0 items-center gap-1.5">
        {livePath ? (
          <a
            href={`${PUBLIC_BASE}${livePath}`}
            target="_blank"
            rel="noopener noreferrer"
            title={livePath}
            className="truncate underline underline-offset-2 hover:text-ink-muted"
          >
            {livePath}
          </a>
        ) : (
          <span className="truncate text-ink-muted" title={`${path} (not published yet)`}>
            {path}
          </span>
        )}
        {pending && (
          <span className="truncate text-warning" title={`${path} once published`}>
            {path} once published
          </span>
        )}
      </div>
      {onSlugChange && (
        <Popover trigger="Edit URL">
          {(close) => (
            <UrlForm
              page={page}
              pagesBelow={pagesBelow}
              onSlugChange={onSlugChange}
              onClose={close}
            />
          )}
        </Popover>
      )}
    </>
  );
}

function UrlForm({ page, pagesBelow, onSlugChange, onClose }) {
  const [slug, setSlug] = useState(page.slug);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const prefix = page.path.slice(0, page.path.lastIndexOf('/') + 1);
  const isHome = (page.live_path || page.path) === '/home';

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSlugChange(slug.trim());
      onClose();
    } catch (err) {
      setError(err.fields?.slug || err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field schema={{ label: 'URL' }} name="slug" htmlFor="page-slug" error={error}>
        <div className={`${controlClass(error)} flex h-10 items-center px-3.75`}>
          <span className="max-w-1/2 truncate text-ink-muted" title={prefix}>
            {prefix}
          </span>
          <input
            id="page-slug"
            autoFocus
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setError(null);
            }}
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </div>
      </Field>
      <div className="flex flex-col gap-1.75 text-xs text-ink-muted empty:hidden">
        {page.live_path && (
          <p>The current URL works until you publish the change, then links to it stop working.</p>
        )}
        {pagesBelow > 0 && (
          <p>
            {pagesBelow === 1
              ? 'The page below this one moves with it.'
              : `The ${pagesBelow} pages below this one move with it.`}
          </p>
        )}
        {isHome && (
          <p className="text-warning">
            This is the home page. With another URL, visitors to / find no page.
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving || !slug.trim() || slug.trim() === page.slug}
        >
          {saving ? 'Saving...' : 'Save URL'}
        </Button>
      </div>
    </form>
  );
}

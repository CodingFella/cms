// editor/src/components/NewsSummary.jsx

import { ExternalLinkIcon, ImageIcon } from '@/components/icons';
import { useMedia } from '@/hooks/useMedia';
import { formatDay } from '@/utils/time';

/**
 * NewsSummary - what a story gets from the news site, which nobody can change here.
 *
 * @param {Object}  fields - The fields of the entry
 * @param {boolean} [canDelete] - Whether the user can delete it
 */
export function NewsSummary({ fields, canDelete }) {
  const { image, publishDate, summary, externalUrl } = fields;
  const { media } = useMedia(image);
  const site = new URL(externalUrl).hostname;

  return (
    <section
      aria-label={`From ${site}`}
      className="@container rounded-control border border-line bg-panel p-3.5"
    >
      <div className="flex flex-col gap-3.5 @md:flex-row">
        <div className="flex h-24 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xs text-ink-faint">
          {media ? (
            <img src={media.thumbnail} alt={media.alt || ''} className="size-full object-cover" />
          ) : (
            <ImageIcon className="size-6" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-muted">{formatDay(publishDate)}</p>
          <p className="mt-1">{summary || <span className="text-ink-muted">No summary</span>}</p>
        </div>
      </div>
      <div className="mt-3.5 space-y-1 border-t border-line pt-3 text-xs text-ink-muted">
        <p>
          The title, photo, date and summary come from {site} and follow changes there.{' '}
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 underline hover:text-ink"
          >
            Open the story
            <ExternalLinkIcon className="size-3" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </p>
        {canDelete && <p>Wrong story? Delete this one and add the right one.</p>}
      </div>
    </section>
  );
}

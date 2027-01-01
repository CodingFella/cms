// editor/src/components/NewsPicker.jsx

import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { formatDay } from '@/utils/time';
import { Field } from '@/components/fields/Field';
import { inputClass } from '@/components/fields/styles';

/**
 * NewsPicker - the link to a story on the news site. Words instead of a link search for
 * one, and choosing a result fills its link in.
 *
 * @param {string}   site     - The name of that site
 * @param {string}   value    - What is in the field
 * @param {Function} onChange - (value) => void
 * @param {Object}   news     - From useNewsStories, for that value
 * @param {boolean}  [disabled]
 */
export function NewsPicker({ site, value, onChange, news, disabled }) {
  const inputRef = useRef(null);
  const { stories, loading, error, isLink } = news;
  const text = value.trim();

  let status = '';
  if (text && loading) status = isLink ? 'Looking up the story...' : 'Searching...';
  else if (text && !stories.length) status = isLink ? `There is no story at this link on ${site}` : 'No stories found';
  else if (text && !isLink) status = `${stories.length} ${stories.length === 1 ? 'story' : 'stories'} found`;

  return (
    <div className="flex flex-col gap-2.5">
      <Field
        schema={{ label: 'Link to the story', required: true }}
        htmlFor="news-link"
      >
        <input
          ref={inputRef}
          id="news-link"
          autoFocus
          value={value}
          placeholder={`Paste a link from ${site}, or search`}
          onChange={(e) => onChange(e.target.value)}
          readOnly={disabled}
          aria-describedby="news-status"
          autoComplete="off"
          className={inputClass()}
        />
      </Field>
      {error && (
        <p role="alert" className="text-danger-ink">
          {error}
        </p>
      )}
      <p id="news-status" role="status" className="text-xs text-ink-muted empty:hidden">
        {error ? '' : status}
      </p>
      {stories.length > 0 && (
        <ul
          aria-label={isLink ? 'The story' : 'Stories'}
          className={`divide-y divide-line rounded-control border border-line-control ${loading ? 'opacity-60' : ''}`}
        >
          {stories.map((story) => (
            <li key={story.url}>
              <StoryRow
                story={story}
                onChoose={
                  isLink || story.entryId || disabled
                    ? undefined
                    : () => {
                        onChange(story.url);
                        // The button that had it is gone.
                        inputRef.current?.focus();
                      }
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StoryRow({ story, onChoose }) {
  const { title, date, thumbnail, entryId } = story;
  const Row = onChoose ? 'button' : 'div';
  return (
    <Row
      {...(onChoose && { type: 'button', onClick: onChoose })}
      className={`flex w-full items-center gap-3.5 px-3.5 py-2.5 text-left ${onChoose ? 'cursor-pointer hover:bg-panel' : ''}`}
    >
      {thumbnail ? (
        <img
          src={thumbnail}
          alt=""
          loading="lazy"
          className={`size-11 shrink-0 rounded-sm object-cover ${entryId ? 'opacity-50' : ''}`}
        />
      ) : (
        <span className="size-11 shrink-0 rounded-sm bg-panel-active" />
      )}
      <span className="min-w-0 flex-1">
        <span className={`block ${entryId ? 'text-ink-muted' : 'font-semibold'}`}>{title}</span>
        <span className="block text-xs text-ink-muted">
          {formatDay(date)}
          {entryId && (
            <>
              {' - '}
              <Link to={`/records/story/${entryId}`} className="underline hover:text-ink">
                Already here
              </Link>
            </>
          )}
        </span>
      </span>
    </Row>
  );
}

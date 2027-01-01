// editor/src/components/fields/GrowingTextarea.jsx

import { controlClass } from './styles';

/**
 * GrowingTextarea - a plain text control as tall as its text, so none of it is
 * out of sight. An invisible copy of the text (`after:`) gives it its height.
 *
 * @param {string}   value
 * @param {Function} onChange       - (newValue) => void
 * @param {boolean}  [singleLine]   - Long text wraps, but can't have line breaks
 * @param {string}   [error]
 * @param {boolean}  [bare]         - Without a frame, for inside of another control
 * @param {string}   [className]    - Classes for the box, such as its minimum height
 * Other props go to the textarea.
 */
export function GrowingTextarea({
  value,
  onChange,
  singleLine = false,
  error,
  bare = false,
  className = '',
  ...props
}) {
  function handleChange({ target }) {
    // Pasted line breaks become spaces. As many characters, so the cursor can stay.
    if (singleLine && target.value.includes('\n')) {
      const { selectionStart, selectionEnd } = target;
      target.value = target.value.replaceAll('\n', ' ');
      target.setSelectionRange(selectionStart, selectionEnd);
    }
    onChange(target.value);
  }

  function handleKeyDown(event) {
    // Enter also confirms a word in Japanese and the like (`isComposing`).
    if (singleLine && event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
    }
  }

  // The padding is on both the textarea and its copy, so that their lines break alike.
  return (
    <div
      data-text={value}
      className={`${bare ? '' : controlClass(error)} grid grid-cols-1 after:pointer-events-none after:invisible after:col-start-1 after:row-start-1 after:px-3.75 after:py-2.25 after:wrap-break-word after:whitespace-pre-wrap after:content-[attr(data-text)_'_'] ${className}`}
    >
      <textarea
        rows={1}
        aria-invalid={!!error || undefined}
        {...props}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className="col-start-1 row-start-1 resize-none overflow-hidden px-3.75 py-2.25 outline-none placeholder:font-normal placeholder:text-ink-faint"
      />
    </div>
  );
}

// Complete class names, because Tailwind reads them from this file.
const WIDTH = { narrow: 'max-w-180', wide: 'max-w-275', full: 'max-w-full' };

// Centered text keeps to the middle of the page, not of a column on the left, so
// its parts have the width, a little more than on the left. Lists and quotes are still read from the left.
const CENTERED_WIDTH = { narrow: '*:max-w-225', wide: '*:max-w-275', full: '*:max-w-full' };
const CENTERED =
  'text-center *:mx-auto [&>:is(ul,ol,blockquote)]:w-fit [&>:is(ul,ol,blockquote)]:text-left';

// The narrow width keeps lines of text readable. A list with columns has short
// lines anyway, so it gets the wide one, and only what is around it stays narrow.
const NARROW_WITH_COLUMNS =
  'max-w-275 [&>:not(.list-columns-2,.list-columns-3)]:max-w-180';
const hasColumns = (body) => /<[uo]l [^>]*\blist-columns-[23]\b/.test(body || '');

function leftWidth({ maxWidth, body }) {
  const width = WIDTH[maxWidth] || WIDTH.narrow;
  return width === WIDTH.narrow && hasColumns(body) ? NARROW_WITH_COLUMNS : width;
}

export default function driver(entry, context) {
  return {
    ...entry,
    layoutClass:
      entry.align === 'center'
        ? `${CENTERED} ${CENTERED_WIDTH[entry.maxWidth] || CENTERED_WIDTH.narrow}`
        : leftWidth(entry),
  };
}

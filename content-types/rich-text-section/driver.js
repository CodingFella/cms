// Complete class names, because Tailwind reads them from this file.
const WIDTH = { narrow: 'max-w-180', wide: 'max-w-275', full: 'max-w-full' };

// Centered text keeps to the middle of the page, not of a column on the left, so
// its parts have the width, a little more than on the left. Lists and quotes are still read from the left.
const CENTERED_WIDTH = { narrow: '*:max-w-225', wide: '*:max-w-275', full: '*:max-w-full' };
const CENTERED =
  'text-center *:mx-auto [&>:is(ul,ol,blockquote)]:w-fit [&>:is(ul,ol,blockquote)]:text-left';

export default function driver(entry, context) {
  return {
    ...entry,
    layoutClass:
      entry.align === 'center'
        ? `${CENTERED} ${CENTERED_WIDTH[entry.maxWidth] || CENTERED_WIDTH.narrow}`
        : WIDTH[entry.maxWidth] || WIDTH.narrow,
  };
}

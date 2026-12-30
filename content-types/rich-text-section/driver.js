// Text is as wide as the page's content. Centered text keeps to the middle of the
// page, a little narrower. Lists and quotes are still read from the left.
// Complete class names, because Tailwind reads them from this file.
const CENTERED =
  'text-center *:mx-auto *:max-w-225 [&>:is(ul,ol,blockquote)]:w-fit [&>:is(ul,ol,blockquote)]:text-left';

export default function driver(entry, context) {
  return { ...entry, layoutClass: entry.align === 'center' ? CENTERED : '' };
}

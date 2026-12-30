// Complete class names, because Tailwind reads them from this file.
const PADDING = { none: 'p-0', small: 'p-4', medium: 'p-8', large: 'p-16' };
const WIDTH = { full: 'max-w-full', wide: 'max-w-300', narrow: 'max-w-200' };

export default function driver(entry, context) {
  return {
    ...entry,
    paddingClass: PADDING[entry.padding] || PADDING.medium,
    widthClass: WIDTH[entry.maxWidth] || WIDTH.full,
  };
}

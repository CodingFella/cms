// Complete class names, because Tailwind reads them from this file.
const WIDTH = { narrow: 'max-w-180', wide: 'max-w-275', full: 'max-w-full' };

export default function driver(entry, context) {
  return {
    ...entry,
    widthClass: WIDTH[entry.maxWidth] || WIDTH.narrow,
  };
}

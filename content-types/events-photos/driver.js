// The mosaic: where each of 17 photos goes on four rows, as
// [row, column, rows, columns]. They fill ten columns, and then it starts again.
const COLUMNS = 10;
const PATTERN = [
  [1, 1, 2, 3], [3, 1, 2, 1], [3, 2, 1, 1], [4, 2, 1, 2], [3, 3, 1, 1], [1, 4, 1, 2],
  [2, 4, 1, 2], [3, 4, 2, 2], [1, 6, 1, 1], [2, 6, 1, 2], [3, 6, 1, 2], [4, 6, 1, 2],
  [1, 7, 1, 1], [1, 8, 2, 3], [3, 8, 2, 1], [3, 9, 1, 2], [4, 9, 1, 2],
];

const number = (value, fallback) => (Number.isFinite(value) ? value : fallback);

function widgetOf(link) {
  try {
    const { protocol, origin, pathname } = new URL(link);
    return protocol === 'https:' && /^\/live\/widget\/\d+$/.test(pathname) ? `${origin}${pathname}?format=html` : null;
  } catch {
    return null;
  }
}

export default function driver(entry, context) {
  const items = (entry.items || [])
    .filter(({ image }) => image)
    .map(({ image, caption, focusX, focusY, zoom }, index) => {
      const [row, column, rows, columns] = PATTERN[index % PATTERN.length];
      const start = column + COLUMNS * Math.floor(index / PATTERN.length);
      return {
        image,
        caption,
        sizes: `(min-width: 62rem) ${Math.max(columns, rows) * 230}px, 230px`,
        // Numbers only, because it goes into a style attribute.
        style:
          `--area: ${row} / ${start} / span ${rows} / span ${columns}; ` +
          `--x: ${number(focusX, 50)}%; --y: ${number(focusY, 50)}%; --zoom: ${number(zoom, 100) / 100}`,
      };
    });
  const isNested = entry.heading?.level === 'h3';
  return {
    ...entry,
    id: context.meta.id,
    items,
    widget: widgetOf(entry.eventsUrl),
    eventsLevel: isNested ? 'h4' : 'h3',
    eventLevel: isNested ? 'h5' : 'h4',
  };
}

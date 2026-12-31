const LEVELS = ['h2', 'h3'];

export default function driver(entry, context) {
  const { style, columns, photoShape, items = [] } = entry;
  const grid = { ...entry, columns: columns || '3' };
  if (style === 'tile') return { ...grid, isTile: true };
  return {
    ...grid,
    // What shared/item-grid takes
    look: style === 'framed' ? 'framed' : 'boxed',
    photo: photoShape === 'square' ? 'square' : 'wide',
    items: items.map(({ heading, url, image, text }) => ({
      title: heading?.text,
      level: LEVELS.includes(heading?.level) ? heading.level : 'h2',
      url,
      image,
      html: text,
    })),
  };
}

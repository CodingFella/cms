const LEVELS = ['h2', 'h3'];
const LOOKS = ['boxed', 'framed', 'beside'];

export default function driver(entry, context) {
  const { style, columns, photoShape, photoSize, items = [] } = entry;
  const grid = { ...entry, columns: columns || '3' };
  if (style === 'tile') return { ...grid, isTile: true };
  return {
    ...grid,
    // What shared/item-grid takes
    look: LOOKS.includes(style) ? style : 'boxed',
    photo: photoShape === 'square' ? 'square' : 'wide',
    photoSize: photoSize || 'small',
    items: items.map(({ heading, url, image, text }) => ({
      title: heading?.text,
      level: LEVELS.includes(heading?.level) ? heading.level : 'h2',
      url,
      image,
      html: text,
    })),
  };
}

const LEVELS = ['h2', 'h3'];

export default function driver(entry) {
  const { style, columns, photoShape, photoSize, items = [] } = entry;
  return {
    ...entry,
    // What shared/item-grid takes
    look: style || 'boxed',
    columns: columns || '3',
    photo: photoShape || 'wide',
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

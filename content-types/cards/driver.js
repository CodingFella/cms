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
    items: items.map(({ heading, url, image, text, buttonLabel, buttonStyle }) => ({
      title: heading?.text || (style === 'tile' ? buttonLabel : ''),
      level: LEVELS.includes(heading?.level) ? heading.level : 'h2',
      url,
      image,
      html: text,
      button: url && style !== 'tile' ? buttonLabel : '', // a tile is a link as a whole
      buttonStyle,
    })),
  };
}

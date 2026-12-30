const COLORS = ['orange', 'green', 'yellow', 'blue', 'red'];
const SHAPES = ['rose', 'palm', 'cross', 'sun', 'shield'];

export default function driver(entry, context) {
  const items = (entry.items || [])
    .filter(({ title, url, name }) => title && url && name)
    .map((item, index) => ({
      ...item,
      number: index + 1,
      color: COLORS.includes(item.color) ? item.color : COLORS[0],
      shape: SHAPES.includes(item.shape) ? item.shape : SHAPES[0],
    }));
  return { ...entry, items, id: context.meta.id, cardLevel: entry.heading?.level === 'h3' ? 'h4' : 'h3' };
}
